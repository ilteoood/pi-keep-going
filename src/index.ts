import type {
  ExtensionAPI,
  ExtensionContext,
  SessionStartEvent,
  SessionTreeEvent,
} from "@earendil-works/pi-coding-agent";
import { Scheduler } from "./scheduler";
import {
  rebuildFromBranch,
  recordCancelled,
  recordCreated,
  recordFired,
} from "./persist";
import { renderWidgetLines } from "./widget";
import { pickCompanion, type CompanionStyle } from "./anim";
import { detectColorMode, type ColorMode } from "./sprite";
import { humanizeDuration } from "./duration";
import { parseKgCommand } from "./command";
import {
  loadSettings,
  defaultSettingsIO,
  globalSettingsPath,
  projectSettingsPath,
  DEFAULT_SETTINGS,
  type KeepGoingSettings,
} from "./settings";
import { getAgentDir } from "@earendil-works/pi-coding-agent";
import { defaultLeaseIO, leasePath, refreshLease, type LeaseRole } from "./lease";

/**
 * pi-keep-going — thin adapter wiring the pure scheduler/settings modules to a
 * live Pi session. The `/kg` command schedules one-shot follow-up messages,
 * either after a duration (`/kg 40m`) or at a time of day (`/kg 19:30`).
 */

const WIDGET_ID = "keep-going";

/**
 * Companion frame interval. Deliberately slower than a spinner: the animation is
 * blinks and ear twitches, which read fine this slow, and the widget can be on
 * screen for hours, where every frame is a wakeup on an otherwise idle process.
 */
const ANIMATION_INTERVAL_MS = 900;

export default function (pi: ExtensionAPI): void {
  let ctx: ExtensionContext | null = null;
  let scheduler: Scheduler | null = null;
  let settings: KeepGoingSettings = DEFAULT_SETTINGS;
  // Advisory single-firer lease: a second pi process on the same session becomes
  // a read-only reader and never fires, so scheduled jobs are sent exactly once.
  const leaseIO = defaultLeaseIO();
  let leaseRole: LeaseRole = "owner";
  let sessionLeasePath: string | null = null;
  let sessionId = "";
  // Companion animation. The style is rolled once per countdown, not per frame,
  // and the timer only exists while something is actually pending.
  let companionStyle: CompanionStyle | null = null;
  let companionTick = 0;
  let animationTimer: ReturnType<typeof setInterval> | null = null;
  let colorMode: ColorMode = "ansi256";
  let canAnimate = false;

  function stopAnimation(): void {
    if (animationTimer) {
      clearInterval(animationTimer);
      animationTimer = null;
    }
  }

  /** Run the frame timer only while a job is pending. */
  function syncAnimation(hasJobs: boolean): void {
    const wanted = canAnimate && hasJobs;
    if (wanted && !animationTimer) {
      animationTimer = setInterval(() => {
        companionTick += 1;
        refreshWidget();
      }, ANIMATION_INTERVAL_MS);
      animationTimer.unref?.();
    } else if (!wanted) {
      stopAnimation();
    }
  }

  function refreshLeaseRole(): void {
    if (!sessionLeasePath) return;
    leaseRole = refreshLease({
      io: leaseIO,
      path: sessionLeasePath,
      self: { pid: process.pid, sessionId },
      now: Date.now(),
    });
  }

  const remaining = (fireAt: number): string =>
    humanizeDuration(Math.max(0, Math.ceil((fireAt - Date.now()) / 1000)));

  const clock = (fireAt: number): string => {
    const d = new Date(fireAt);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  function refreshWidget(): void {
    if (!ctx || !scheduler) return;
    const jobs = scheduler.list();

    if (jobs.length === 0) {
      // Reset so the next countdown rolls a fresh animal.
      companionStyle = null;
      companionTick = 0;
    } else if (companionStyle === null) {
      companionStyle = pickCompanion();
    }

    const companion =
      canAnimate && companionStyle
        ? { style: companionStyle, tick: companionTick, mode: colorMode }
        : null;

    ctx.ui.setWidget(WIDGET_ID, renderWidgetLines(jobs, Date.now(), companion) ?? undefined);
    syncAnimation(jobs.length > 0);
  }

  function createScheduler(): Scheduler {
    return new Scheduler({
      now: () => Date.now(),
      isIdle: () => ctx?.isIdle() ?? true,
      sendUserMessage: (content, options) => pi.sendUserMessage(content, options),
      recordCreated: (job) => recordCreated(pi, job),
      recordCancelled: (id) => recordCancelled(pi, id),
      recordFired: (id) => recordFired(pi, id),
      onChange: refreshWidget,
      onTick: () => {
        refreshLeaseRole();
        refreshWidget();
      },
      canFire: () => leaseRole === "owner",
      onFire: (job, meta) => {
        if (meta.late) {
          ctx?.ui.notify(`Sent scheduled message after resume: "${job.message}"`, "info");
        }
      },
    });
  }

  function loadConfig(sessionCtx: ExtensionContext): KeepGoingSettings {
    return loadSettings({
      io: defaultSettingsIO(),
      globalPath: globalSettingsPath(),
      projectPath: sessionCtx.isProjectTrusted() ? projectSettingsPath(sessionCtx.cwd) : null,
    });
  }

  function setup(sessionCtx: ExtensionContext): void {
    ctx = sessionCtx;
    settings = loadConfig(sessionCtx);
    // Only the TUI draws widgets; elsewhere the frame timer would be pure waste.
    canAnimate = sessionCtx.mode === "tui";
    colorMode = detectColorMode(process.env);
    stopAnimation();
    companionStyle = null;
    companionTick = 0;
    scheduler?.stop();
    scheduler = null;
    sessionLeasePath = null;
    // A session without a UI (print/json mode, subagent children) runs one prompt
    // and exits, so a scheduled job could never fire there; stay fully inert
    // instead of writing leases or replaying due jobs.
    if (!sessionCtx.hasUI) return;
    sessionId = sessionCtx.sessionManager.getSessionId();
    sessionLeasePath = leasePath(getAgentDir(), sessionId);
    refreshLeaseRole();
    scheduler = createScheduler();
    scheduler.load(rebuildFromBranch(sessionCtx.sessionManager));
    scheduler.start();
    refreshWidget();
  }

  pi.on("session_start", (_event: SessionStartEvent, sessionCtx: ExtensionContext) => {
    setup(sessionCtx);
  });
  pi.on("session_tree", (_event: SessionTreeEvent, sessionCtx: ExtensionContext) =>
    setup(sessionCtx),
  );
  pi.on("session_shutdown", () => {
    scheduler?.stop();
    scheduler = null;
    stopAnimation();
    companionStyle = null;
    ctx = null;
  });

  pi.registerCommand("kg", {
    description:
      "Schedule a one-shot follow-up message (/kg 40m keep going, /kg 19:30). Also: /kg list, /kg cancel.",
    getArgumentCompletions: (prefix: string) => {
      const options = ["list", "cancel", "10m", "30m", "1h", "19:30"];
      const items = options
        .filter((option) => option.startsWith(prefix))
        .map((value) => ({ value, label: value }));
      return items.length > 0 ? items : null;
    },
    handler: async (args: string, commandCtx: ExtensionContext) => {
      // Without a UI the process exits after this prompt; nothing would fire.
      if (!commandCtx.hasUI) return;
      ctx = commandCtx;
      if (!scheduler) {
        scheduler = createScheduler();
        scheduler.start();
      }
      await runCommand(args, commandCtx);
    },
  });

  async function runCommand(args: string, c: ExtensionContext): Promise<void> {
    const sched = scheduler;
    if (!sched) return;
    const command = parseKgCommand(args, settings.defaultMessage, Date.now());

    switch (command.kind) {
      case "help":
        c.ui.notify(
          "Usage: /kg <40m|2h30m|90s|19:30> [message] | /kg list | /kg cancel",
          "info",
        );
        return;

      case "error":
        c.ui.notify(command.reason, "error");
        return;

      case "list": {
        const jobs = sched.list();
        if (jobs.length === 0) {
          c.ui.notify("No scheduled messages.", "info");
          return;
        }
        const lines = jobs.map((job) => `• ${remaining(job.fireAt)} — ${job.message}`);
        c.ui.notify(`Scheduled:\n${lines.join("\n")}`, "info");
        return;
      }

      case "cancel": {
        const jobs = sched.list();
        if (jobs.length === 0) {
          c.ui.notify("Nothing to cancel.", "info");
          return;
        }
        if (jobs.length === 1) {
          sched.cancel(jobs[0].id);
          c.ui.notify(`Cancelled "${jobs[0].message}".`, "info");
          return;
        }
        const labels = jobs.map(
          (job, i) => `${i + 1}. ${remaining(job.fireAt)} — ${job.message}`,
        );
        const choice = await c.ui.select("Cancel which scheduled message?", labels);
        if (!choice) return;
        const index = labels.indexOf(choice);
        if (index >= 0) {
          sched.cancel(jobs[index].id);
          c.ui.notify(`Cancelled "${jobs[index].message}".`, "info");
        }
        return;
      }

      case "schedule": {
        const job = sched.add({
          fireAt: command.fireAt,
          message: command.message,
          kind: "manual",
        });
        c.ui.notify(
          `Scheduled "${job.message}" at ${clock(job.fireAt)} (${remaining(job.fireAt)} from now).`,
          "info",
        );
        return;
      }
    }
  }
}
