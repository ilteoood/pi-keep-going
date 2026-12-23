# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] — 2026-12-23

### Added

- `/kg` accepts a time of day: `/kg 19:30` or `/kg 19.30` schedules the message
  at that clock time — today when it is still ahead, tomorrow otherwise.

### Removed

- All provider usage-limit auto-resume (Anthropic, OpenAI Codex, Google Gemini),
  the `/kg auto` subcommand, and the provider detection/usage-API code.
- The retirement notice pointing at pi-seat.
- The `autoResume` settings block; `keep-going.json` now only carries
  `defaultMessage`.
- Translated READMEs; the English README is the only one.

## [1.3.0] — 2026-12-23

### Deprecated

- pi-keep-going is retired in favor of pi-seat, which resumes after usage
  limits and can switch accounts. This is the last release of that line.

