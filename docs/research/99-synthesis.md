# 99 — Synthesis: from evidence to Cadence design decisions

This file maps each verified finding in `docs/research/` to a concrete,
target design decision for Cadence. These are not all shipped features, and
the research does not establish that Cadence itself improves health or focus.
The implementation status below separates the current product from the
evidence-informed roadmap. Every row links back to the papers in the theme
files and index in `README.md`.

## Current implementation status

| Area | Status | What the app does today |
| --- | --- | --- |
| A. Time awareness | Implemented | Manual task and activity timers, a live shell clock, a floating pill, and session history. Product effects have not been evaluated. |
| B. Gentle interruption | Not implemented | There is no break-nudge engine. Pill expansion is timer feedback, not a break alert. |
| C. Boundary-aware delivery | Not implemented | No user activity sensing or deferred notification delivery. |
| D. Attention residue | Not implemented | No “still working?” or reschedule interaction because scheduled nudges do not exist yet. |
| E. Structured cadence | Not implemented | No default or user-editable break schedule. The default interval remains an open question. |
| F. Breaks and breathing | Partial | Optional one-minute paced breathing is available; stretch and hydration prompts are not. |
| G. No guilt framing | Implemented in current copy | No streaks, missed-day scores, or screen-time morality. |
| H. Social connection | Deferred | No relationship-based prompts; the synthesis explicitly defers these until scheduling exists. |
| I. Flow protection | Deferred | No session-level nudge silencing because nudges are not implemented. |
| J. GPUI evaluation | Deferred | Continue the Tauri prototype; compare native behavior and resource use before considering a rewrite. |
| K. Everyday plans | Implemented in the current model | Tasks, projects, one level of subtasks, reusable activities, and tracked sessions. |

The current implementation therefore follows the low-friction time-tracking,
optional breathing, and non-judgmental copy decisions. It does not yet fulfill
the research plan for scheduled breaks, attention-aware notifications, or
flow controls. Those are incomplete product work, not evidence that reminders
should be added without the unresolved cadence and deferral decisions.

---

## A. Time awareness → manual task timers (MVP feature 1)

- **Mark 2005:** work is naturally fragmented; awareness of where time goes is
  not spontaneous, it must be surfaced.
- **Decision:** Cadence shows task timers prominently (main window + pill),
  because the measurement itself is the intervention.

## B. Stress cost of interruption → gentle, dismissible nudges only

- **Mark 2008:** interruption degrades well-being even when work still gets
  done.
- **Decision:** never a hard modal. Always dismissible. Optional sound is
  non-disorienting (single soft tone). Escalation ladder is order-of-magnitude
  slower than chat apps: pill glow → popup → sound; never all three instantly.

## C. Interruption timing → boundary-aware delivery

- **Bailey & Konstan 2006:** deferral of seconds to a task boundary mitigates
  most disruption.
- **Decision (v1 nudge engine):** check for recent user activity pause
  (keyboard/mouse idle ≥ N seconds, or app focus change) *before* firing;
  otherwise defer up to a cap, then fire with the gentle pattern anyway.

## D. Attention residue → "still working?" is a first-class button

- **Leroy 2009:** unfinished tasks follow you; switching mid-task is costly.
- **Decision:** the nudge offers "still heads-down — re-schedule me in 30 min"
  as a first-class option, so dismissing ≠ abandoning.

## E. Structured cadence → opinionated defaults with a rhythm users can edit

- **Biwer 2023:** externally structured break cadence beat self-regulation on
  fatigue/mood and equalled it on task completion.
- **Decision:** Cadence ships with an opinionated default rhythm (TBD with you,
  e.g., nudge every ~50–75 min of unbroken work) rather than making you dream
  up your own schedule; settings exist but defaults are the product.

## F. Micro-breaks & breath → what the break actually is

- **Albulescu 2022:** micro-breaks ≤10 min reliably improve vigor/fatigue;
  longer breaks needed for true performance recovery on depleting tasks.
- **Zaccaro 2018:** 30–60s of paced slow breathing (~5–6 breaths/min, the
  literature's slow-breathing regime) measurably shifts autonomic state.
- **Decision:** break options in v1: (1) stand & stretch prompt, (2) 30–60 s
  paced-breathing animation, (3) hydrate reminder; optionally "reach out"
  message anchor once schedule features stabilize.

## G. Screens are not the enemy → no guilt framing, ever

- **Orben & Przybylski 2019; Orben et al. 2019:** screen-time effects on
  well-being are tiny and methodologically fragile.
- **Ansari et al. 2024:** forced abstinence helps only a little and
  inconsistently.
- **Decision:** never "you've used your computer too long today." Cadence's
  copy centers on body, breath, and people — not device morality.

## H. Connection is the founding premise → nudges reference real human scale

- **Holt-Lunstad 2010 (OR = 1.50 survival benefit from strong social ties) and
  2015 (loneliness / isolation both independent mortality risks):** connection
  is a primary health factor, not a soft add-on.
- **Sandstrom & Dunn 2014:** weak-tie micro-contact measurably improves daily
  well-being.
- **Decision:** when schedule features stabilize, the high-value social nudge
  is *small by design*: "send one message while you make tea" is a legitimate,
  evidence-backed interaction size given your ≤30-min WhatsApp pattern.

## I. Flow is a stakeholder, not an obstacle → protect it

- **Csikszentmihalyi & LeFevre 1989:** flow is where people report their best
  moments, and it happens at work.
- **Decision:** the nudge session can be silenced for an entire session
  ("genius mode" — extended self-approved delay, e.g., 2h cap) — respecting
  flow without abandoning the body/humans entirely.

## J. Native UI framework → evaluate GPUI after the Tauri prototype

- **Question:** could a native Rust UI better support Cadence's low-distraction
  pill while using fewer resources than the current Tauri shell?
- **Decision:** keep building the prototype in Tauri. Schedule a small GPUI
  spike before considering a rewrite; GPU acceleration alone does not establish
  lower idle resource use, and GPUI remains pre-1.0 and actively developed.
- **Evaluation:** compare equivalent idle and active states on the same machine
  for resident memory, idle CPU, wakeups, startup time, input latency, and
  bundle size. Verify always-on-top, transparent/click-through behavior, and
  Wayland/X11 support for the pill before deciding whether a broader migration
  has value.

## K. Everyday plans → light structure, repeated activities, honest time

- **Mark 2005 and 2008:** work is fragmented, and interruptions can add stress
  even when people still finish tasks.
- **Leroy 2009:** unfinished tasks can leave attention residue when people
  switch contexts.
- **Design inference:** make capture quick, let projects hold optional groups
  of actionable tasks, and give completion a clear, low-pressure signal. Do
  not require priorities, deadlines, or a prescribed workday to use the timer.
- **Product decision:** activities are reusable time labels for things people
  return to, including routines and personal categories such as reading, walks,
  cooking, or connection. Repeated sessions form their history; no streak or
  missed-day framing is needed.
- **Copy decision:** describe the next useful action in empty states, keep
  sessions optional, and use neutral language about time. Never imply that a
  quiet day or an unfinished list is a personal failure.

---

## Decisions closed

**Data storage (resolved):** SQLite in Tauri (Rust) is implemented, with
versioned schema migrations. This is no longer an open question.

## Open questions for the next session (partner to answer or veto)

1. Default nudge interval: 50 min? 75 min? 90 min? The evidence base doesn't
   dictate one number; it dictates *rhythm exists* and *breaks are bounded*.
2. Genius-mode cap: if you silence nudges, when do they force-return? A hard
   cap (e.g., 3h) vs none at all for MVP?
