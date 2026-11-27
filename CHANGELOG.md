# Changelog

All notable changes to Cadence are documented in this file, added under
each release.

Cadence follows **[Keep a Changelog](https://keepachangelog.com/en/1.1.0/)**,
**[Semantic Versioning](https://semver.org)** (`MAJOR.MINOR.PATCH` — pre-1.0,
the `0.y.z` phase may break between minors as the product finds its shape),
and **[Conventional Commits](https://www.conventionalcommits.org)** for
commit messages. Every release is tagged on git as `vX.Y.Z` (annotated).

Version source of truth: `src-tauri/Cargo.toml` — synced into
`package.json` / `tauri.conf.json` via `scripts/sync-version.sh`.

## [Unreleased]

### Added
- Task status: Backlog, In progress, or Done replaces the completion
  checkbox. Starting a session promotes a task to In progress, and Done
  still blocks timing and new smaller steps.
- Projects group related tasks, while reusable activities (such as reading,
  walks, or cooking) collect repeated time sessions without turning them into
  streaks or obligations.
- Tasks can be marked complete, and sessions retain their project or activity
  context in the day log.
- Desktop app shell: full-height sidebar (Today / Projects / Activities / Settings) with a
  scrolling content pane — the window behaves like an app, not a web page.
- Today combines quick task capture, optional project assignment, completion,
  one-step timer controls, cumulative task time, and a chronological log for
  the current day.
- Projects collect related tasks and show their combined tracked time.
- Activities are reusable time labels for routines or personal categories;
  repeated sessions build a history without streaks or missed-day pressure.
- Breathe page: a one-minute paced-breathing ritual (4s in, 6s out, six
  cycles) driven by a small frontend state machine.
- Icons from the Lucide library (https://lucide.dev, ISC) delivered through
  `unplugin-icons` as build-time Solid components for navigation and
  transport controls; no glyph stand-ins.

### Changed
- Starting a session now leads with the floating pill and hides the main
  window; ending the session restores it. The tray's start item opens
  Cadence instead of starting a session without a task.
- Archive actions on Today and Projects confirm in place and say that
  tracked time is kept.
- Task completion is read from a single status value, so lists, filters
  and guards cannot disagree about whether a task is done.
- Today, Projects, Activities, and Settings now use plain-language guidance
  aimed at personal routines and everyday plans. Empty states explain a useful
  next step in place.
- The shared accent now uses Cadence's documented warm amber palette.
- The sidebar active item now updates reactively when the route changes.
- The pill no longer shows an assumed 25-minute progress target; its visual
  state reflects only the running timer and its controls.
- Starting a different task during an active session now surfaces the existing
  stop-before-switch instruction instead of silently leaving the old task
  running.
- Today, Projects, Activities, and Settings use one shared dark shell. The
  main screens favor direct lists, clear next steps, and context beside time
  totals instead of dashboard cards.
- The breathing guide keeps its start control visible at the default window
  size, beside a paced orb, so the exercise begins without scrolling.
- One color recipe on every surface: neutral ground and warm amber for active
  time and primary controls. The breathing guide keeps the same recipe, with
  its neutral orb taking the amber hairline and glow only while in use.
- Visual identity rebuilt on its stated DNA: dark-first with Linear's
  discipline (hairline borders, weight-over-size hierarchy, quiet greys) and
  Rize's warmth (one living amber accent, big honest numbers).
- Icons switched from hand-vendored geometry to the Lucide library via
  `unplugin-icons` (`~icons/lucide/*`): components are generated at build
  time and compiled by our own Solid 2 transform, avoiding `lucide-solid`'s
  hard coupling to the Solid 1 runtime (`splitProps` no longer exists).
- Palette derived from research and vision science, not imitation: warm ember
  `#d68d2e` for engaged states and `#d4573f` for errors only, on neutral
  ground. Full derivation in
  `docs/design/palette.md`; WCAG ratios documented in `src/theme.css`.
- Type: Overpass (Highway Gothic signage lineage — made to be read at a
  glance) for UI; Overpass Mono for every number the clock touches. Design
  tokens live once in `@theme` (`src/theme.css`); fontsource subsets strip
  OpenType features, so tabular digits come from the mono family itself.
- Start/Pause/Resume collapsed into a single state-labeled control derived
  from the timer FSM on every surface (Home, pill); "End session" is the
  only secondary action.
- Ambient motion reduced to one motif: a ~6 breaths/minute pulse on the
  running state, disabled under `prefers-reduced-motion`.
- Timer core extracted into an explicit finite state machine
  (`src-tauri/src/timer.rs`): each phase holds only the data valid in that
  state, transitions are total functions, and transition assumptions are
  covered by unit tests.
- Status copy unified across surfaces: the Home page now uses the pill's
  wording (`Ready`/`Focus`/`Paused`, `Resume` instead of `Focusing`/`Continue`).
- Task archiving wired: the task detail panel can archive a task (two-step
  confirm, blocked while the task is on the clock); archived tasks leave
  the list. The backend command existed since 0.2.0 but had no UI.
- The floating pill is a dynamic island: a click-through capsule that shows
  only the status dot and the clock at rest, opens on hover (hover is
  detected by a Rust cursor poll so it works while click-through) or for a
  couple of seconds whenever the timer state changes, and closes when the
  cursor leaves. Morph uses one eased width transition; reduced motion
  collapses it instantly.

### Removed
- Release Please automation; releases are cut manually with
  `scripts/sync-version.sh` and annotated tags.
- Dead `timer_reset` command and frontend export — it was identical to
  stop and never called from any surface; the tray "Reset timer" item
  kept its direct-to-impl path.

## [0.2.0] — 2026-10-27

### Added
- SQLite persistence (via `sqlx`) with a versioned migration system:
  `tasks` and `sessions` tables in a strict BCNF design, WAL journal mode,
  foreign keys enabled. Database lives in the OS app-data dir.
- Task timer: `Start` records a session against the selected task;
  `Stop`/`Reset` (from the Home window, the floating pill, or the tray menu)
  all finalize the session. Worked seconds exclude paused time.
- Task management commands: quick-create, list, archive.
- Home page: task picker + quick-create, and a **Today** list of recorded
  sessions (task, time window, worked duration).
- Floating pill now displays the name of the current task.
- Version sync script (`scripts/sync-version.sh`, with `check` mode) and
  this changelog.

## [0.1.0] — 2026-10-14

### Added
- Initial Tauri v2 + SolidJS + Tailwind app shell with routing and two
  windows (`main` and the floating always-on-top `pill`).
- Rust-backed timer (status/elapsed ticks, single source of truth in
  Rust, sync across windows) with start/pause/stop/reset.
- Close-to-tray behavior and a tray menu (show, start/pause, reset,
  pill toggle, quit).

[Unreleased]: https://github.com/Michael-cmd-sys/cadence/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/Michael-cmd-sys/cadence/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Michael-cmd-sys/cadence/releases/tag/v0.1.0
