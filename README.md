# pi-keep-going

Schedules one-shot follow-up messages for a [Pi](https://pi.dev) session —
after a duration or at a time of day — and keeps a countdown widget above the
editor while anything is pending.

## Install

```bash
pi install npm:pi-keep-going
```

Pi prompts you to run `pi update --extensions` only when a new **version** is
published: for an npm source it compares the installed `package.json` version
against the registry. Leave the spec unversioned — `npm:pi-keep-going@1.0.0`
counts as pinned, and Pi skips update checks for pinned sources entirely.

To hack on it, install a clone by path instead. A local-path install is
referenced from `~/.pi/agent/settings.json`, not copied, so your edits take
effect on the next Pi start:

```bash
git clone https://github.com/ilteoood/pi-keep-going
pi install ./pi-keep-going
```

## `/kg` command

| Command | Effect |
| --- | --- |
| `/kg 40m keep going` | Send `keep going` after 40 minutes. |
| `/kg 2h30m` | Send the default message (`keep going`) after 2h30m. |
| `/kg 90s ship it` | Duration is largest-unit-first: `d h m s`, each unit at most once. |
| `/kg 19:30 standup` | Send `standup` today at 19:30. |
| `/kg 19.30 standup` | The dot separator works too. A time already past today rolls over to tomorrow. |
| `/kg list` | List pending scheduled messages. |
| `/kg cancel` | Cancel a scheduled message (prompts when several are pending). |
| `/kg help` | Show usage. A bare `/kg` does the same. |

Scheduled jobs are persisted per branch, so they survive `/tree`, `/fork`, and
reload. Timers use an absolute fire timestamp checked on a 30s tick, so a job
still fires correctly after the machine sleeps. Nothing enters the LLM context
except the final message that is actually sent.

## Countdown widget

While anything is pending, a countdown sits above the editor with a small
animated companion — a dog or a cat, chosen at random each time a countdown
starts:

```text
⏱ keep going in 7m 58s (14:23)
```

The art is original pixel art, drawn as truecolor half-blocks so one terminal
cell carries two pixels. Colour degrades on its own: 24-bit where the terminal
advertises it, 256 colours otherwise, and flat ASCII art when there is no colour
at all. Frames advance every 900ms, and the timer only exists while a job is
pending — an idle session is left completely alone.

## Settings

Everything below already has a working default — you only need a config file to
change behavior, e.g. to send a different default message.

Global config lives at `<pi agent dir>/keep-going.json`. A project-local
override at `<cwd>/<pi config dir>/keep-going.json` is applied **only when the
project is trusted**. Later layers win; unknown or invalid fields are ignored.

```jsonc
{
  "defaultMessage": "keep going"
}
```

## How it stays safe

- **Single-firer lease** — if two Pi processes attach to the same session, an
  advisory lock elects one firer; the other runs read-only so a job is sent
  exactly once.
- **Sleep-safe firing** — jobs carry an absolute fire timestamp compared on a
  fixed tick, so everything already due fires on the first tick after a wake.

## Development

```bash
npm install
npm run typecheck
npm test
pi -e ./src/index.ts   # load locally
```

`@earendil-works/pi-coding-agent` is a **peer dependency** — it is provided by
the Pi runtime that loads the extension, so it must not be bundled. It is also a
dev dependency here so `tsc` and `vitest` resolve it locally.
