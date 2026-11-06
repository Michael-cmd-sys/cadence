# Cadence — agent guidelines

## Scope
Work only inside this repository. Never read or explore outside it; if the target is unclear, ask.

## Design DNA
Desktop app, dark-first: Linear's discipline (hairline borders, weight-over-size hierarchy, quiet greys) + Rize's warmth (one living amber accent, big honest numbers). It is an app shell — full-height sidebar plus scrolling pane — never a web page: content anchors top-left, controls are 32px tall, the body never scrolls (the pane does). Light backgrounds, paper textures, editorial serif italics, and centered marketing layouts are all off-identity.

## Styling
Tailwind v4 everywhere. Design tokens are defined once in `@theme` (`src/theme.css`) and consumed as utilities (`bg-canvas`, `text-ink-2`, `border-line`, `bg-accent`, …). Raw CSS is reserved for what utilities cannot express: the transparent Tauri window shells (`pill.css`), the select chevron, and base body/scrollbar/selection rules. Never create another design-system stylesheet.

Type: Overpass for all UI (descended from Highway Gothic road signage — built to be read at a glance, which is the pill's whole job); Overpass Mono for every number the clock touches (timer, durations, timestamps, counters). Fontsource subsets strip OpenType features, so `tnum` cannot be relied on — the mono family is the only trustworthy tabular voice.

One primary action per surface: Start/Pause/Resume are a single state-labeled control derived from the timer FSM (`timerView`); "End session" is the only secondary action.

Motion: `.breathe` (~6 breaths/min) is the only ambient motion, and it only ever marks the running state; `prefers-reduced-motion` kills it.

## State
Whenever state could hold an invalid combination, model it as a finite state machine:
- each variant carries only the data valid in that state,
- transitions are total functions that `match` on the current state,
- invalid transitions are no-ops or errors, never corrupted state.

Make invalid states unrepresentable. On the TS side keep unions exhaustive (`satisfies Record<Status, …>` maps).

## Tests
A test is an assumption about how the system should work. Once written, a test is frozen: never edit it unless the user explicitly asks. When a test fails, first ask whether the assumption was wrong or whether only the code must change. A test is deleted and rewritten fresh only after the user approves the behavior change that invalidated it.

## Comments
No lengthy comments. They mislead future collaborators about what the code is truly about. Code explains itself; write a comment only when a constraint is invisible in the code, and keep it to one line.

## Scope of work
YAGNI. No premature optimization, no speculative abstractions, no unrequested features.
