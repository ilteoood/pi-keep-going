import { describe, it, expect } from "vitest";
import {
  DEFAULT_SETTINGS,
  loadSettings,
  mergeSettings,
  parseSettings,
  type SettingsIO,
} from "../src/settings";

function ioFrom(files: Record<string, unknown>): SettingsIO {
  return {
    readJson: (path: string) => (path in files ? files[path] : null),
  };
}

describe("parseSettings", () => {
  it("returns defaults-shaped empty object for junk", () => {
    expect(parseSettings(null)).toEqual({});
    expect(parseSettings("nope")).toEqual({});
    expect(parseSettings(42)).toEqual({});
  });

  it("keeps a valid defaultMessage and drops unknown fields", () => {
    expect(parseSettings({ defaultMessage: "carry on", junk: 1 })).toEqual({
      defaultMessage: "carry on",
    });
  });

  it("drops a non-string defaultMessage", () => {
    expect(parseSettings({ defaultMessage: 42 })).toEqual({});
  });
});

describe("mergeSettings", () => {
  it("starts from defaults", () => {
    expect(mergeSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("lets later layers win", () => {
    const merged = mergeSettings(
      { defaultMessage: "one" },
      { defaultMessage: "two" },
    );
    expect(merged.defaultMessage).toBe("two");
  });

  it("keeps the default when no layer sets the field", () => {
    expect(mergeSettings({}).defaultMessage).toBe(DEFAULT_SETTINGS.defaultMessage);
  });
});

describe("loadSettings", () => {
  const globalPath = "/tmp/global.json";
  const projectPath = "/tmp/project.json";

  it("reads the global layer", () => {
    const s = loadSettings({ io: ioFrom({ [globalPath]: { defaultMessage: "go" } }), globalPath });
    expect(s.defaultMessage).toBe("go");
  });

  it("lets the trusted project layer win over global", () => {
    const s = loadSettings({
      io: ioFrom({
        [globalPath]: { defaultMessage: "global" },
        [projectPath]: { defaultMessage: "project" },
      }),
      globalPath,
      projectPath,
    });
    expect(s.defaultMessage).toBe("project");
  });

  it("never reads the project layer when it is untrusted", () => {
    const s = loadSettings({
      io: ioFrom({
        [globalPath]: { defaultMessage: "global" },
        [projectPath]: { defaultMessage: "malicious" },
      }),
      globalPath,
      projectPath: null,
    });
    expect(s.defaultMessage).toBe("global");
  });

  it("falls back to defaults when both files are missing", () => {
    const s = loadSettings({ io: ioFrom({}), globalPath });
    expect(s).toEqual(DEFAULT_SETTINGS);
  });
});
