# Cadence — Product Foundations, Research Priorities & MVP Scope

**Status:** Working proposal — decisions remain open  
**Last reviewed:** 2026-11-18  
**Purpose:** Give future work on Cadence a durable product-level reference. This document connects the existing research library to the product problem, intended audience hypotheses, MVP boundary, validation scenarios, and the next decisions required before implementation.

> This is a working product hypothesis, not a claim that the proposed design has been validated. Keep confirmed decisions, assumptions, and unresolved questions separate.

## 1. Product definition

Cadence is a local-first personal planning and time-awareness application that helps people organise commitments, allocate time intentionally, understand how they actually spend it, and recover constructively when plans change.

The intended bridge is between **what I meant to do** and **what actually happened**. Task organisation gives work structure; planning expresses intention; sessions record reality; reflection helps the user make a better next decision.

Cadence should not require people to account for every minute, maintain streaks, or treat an imperfect day as failure.

### 1.1 Core problem hypothesis

People with several self-directed responsibilities can struggle to:

- Decide what deserves attention now.
- Turn intentions into realistic allocations of time.
- Maintain awareness of where their time goes.
- Reconcile plans with interruptions, overruns, underestimates, and changing priorities.
- Resume and re-plan without first having to clean up an intimidating backlog.

**Hypothesis:** A lightweight system that connects planning, actual time tracking, and useful reflection can help people make more realistic decisions about their time.

This is a hypothesis to test. It is not yet established that all these problems are equally important, or that one application should solve all of them in its first release.

## 2. Intended audience — deliberately unresolved

The initial audience has not yet been selected. The following are research segments, not final personas or marketing claims.

1. **University students:** balancing coursework, independent study, deadlines, exams, and personal responsibilities.
2. **Knowledge workers and software developers:** managing self-directed tasks, projects, deep work, meetings, and interruptions.
3. **People with varied or irregular schedules:** managing household responsibilities, personal projects, learning, care work, or shifting commitments.

These groups may share a need for better time awareness, but their planning constraints differ. For example, a student may plan around classes and assignment deadlines; a developer may plan around meetings and project work; someone with an irregular schedule may not be able to commit to fixed blocks far in advance.

### Audience decision to make

Choose one primary initial audience for validation, while keeping the underlying product model general enough not to encode unnecessary assumptions about that group.

Do not choose an audience merely because it is familiar or convenient. Compare:

- How frequently the problem occurs.
- How painful the current workaround is.
- Whether the proposed workflow fits their actual day.
- Whether they would use both planning and time tracking.
- Whether the application offers a meaningful advantage over their existing tools.

**Current position:** no primary audience has been confirmed.

## 3. Product positioning question

Two possible centres of gravity need to be distinguished:

- **Planning-first:** Cadence helps users decide what to do and when; time tracking evaluates how the plan went.
- **Time-awareness-first:** Cadence helps users understand where time goes; planning provides the structure for making that awareness actionable.

The current product direction leans toward time awareness as the differentiator, supported by intentional planning. This remains an open positioning hypothesis, not a final decision.

A useful test is whether users would still find Cadence valuable if they already had a task manager, but lacked a trustworthy way to compare intended time with actual time.

## 4. Research map

The repository already contains a 16-paper research library across seven themes. Preserve and build on that work rather than starting a parallel bibliography.

See the existing theme papers and `99-synthesis.md` in this directory.

### 4.1 Existing coverage

- Interruption costs and attention-aware systems.
- Breaks, recovery, and reminder effectiveness.
- Flow and optimal experience.
- Notification design.
- Social connection and weak ties.
- Screen use and wellbeing.
- Breathing and physiological relaxation.

This is useful groundwork for Cadence's humane interaction philosophy, interruption handling, and optional break experience.

### 4.2 Important gaps to investigate

| Area | Questions the research must answer | Product decisions affected |
|---|---|---|
| Time management and planning | How do people choose priorities and translate goals into daily plans? | Today, focus selection, planning workflow |
| Time estimation and timeboxing | How accurate are estimates? When do fixed blocks help or create pressure? | Timebox model, overruns, flexible allocations |
| Procrastination and task resumption | What helps people start, stop, and return to work? | Starting friction, recovery experience |
| Personal informatics | How should collected data become understandable reflection and action? | Daily/weekly insights, history |
| Motivation and behaviour | Which forms of feedback support autonomy without creating guilt or reward-chasing? | Feedback, animations, possible gamification |
| UX and accessibility | How can dense plans and time information remain usable and accessible? | Interaction design, visual hierarchy, motion |
| Contextual diversity | How do planning constraints differ across student, professional, and irregular schedules? | Audience choice, defaults, assumptions |

For each new source, record its full bibliographic details, source link, study context, method, main finding, limitations, and the specific Cadence question it informs. Distinguish evidence from interpretation. Do not translate a finding directly into a feature without considering its context and limitations.

### 4.3 Research outputs

- An evidence map showing which product questions have support and which remain uncertain.
- Concise source summaries with limitations and links.
- A decision log connecting evidence to proposed design choices.
- A competitive review of relevant tools, including task managers, calendar-first planners, and time trackers.
- A list of questions that require user interviews or workflow testing rather than more papers.

### 4.4 Competitive analysis

Investigate representative products such as TickTick, Todoist, Akiflow, Sunsama, Amazing Marvin, ActivityWatch, and Super Productivity.

Compare them on the dimensions that matter to Cadence:

- Task, project, and subtask organisation.
- Calendar and timeboxing behaviour.
- Actual time tracking and planned-versus-actual comparison.
- Rescheduling and missed-task recovery.
- Daily and weekly reflection.
- Offline/local-first operation and data ownership.
- Complexity, onboarding effort, and pricing.

The purpose is not to copy feature lists. Identify unmet needs, trade-offs, and where Cadence could be meaningfully different. Verify current product capabilities during the review.

## 5. Proposed MVP

The MVP should validate one coherent loop:

**Capture work → choose focus → allocate time → track what happens → reflect → adjust the next plan.**

### 5.1 Core capabilities

#### A. Tasks and projects

- Capture tasks quickly.
- Organise related work into projects and subtasks.
- Distinguish a planned work date from a genuine deadline.
- Keep importance/priority optional rather than requiring users to classify every task.
- Allow the user to choose a main focus for the day.

#### B. Planning and timeboxes

- Support fixed blocks with a planned start and end.
- Support flexible allocations that have a duration but no fixed start time.
- Allow more than one planned block for a task.
- Make it easy for the user to move, shorten, extend, or remove a plan.
- Avoid silently treating an estimate as a commitment or deadline.

#### C. Actual time tracking

- Record sessions against the work being done.
- Support start, pause, resume, and finish.
- Preserve actual elapsed work independently of the planned duration.
- Handle application restart and interrupted sessions safely.
- Make it possible to understand how sessions relate to tasks, projects, and activity categories.

#### D. Today and recovery

- Show the selected daily focus and relevant planned commitments.
- Distinguish a missed planned work date from an overdue deadline.
- Keep unfinished work available without forcing a backlog-cleanup ritual.
- Offer clear next actions such as resume, reschedule, break down, dismiss from the current view, or abandon.
- Ensure dismissing an item does not silently complete or delete it.

#### E. Reflection

- Compare planned and actual time without implying that a longer session is automatically bad.
- Explain overruns and unfinished blocks as information, not moral failure.
- Provide a useful daily and weekly view once enough reliable data exists.
- Avoid presenting incomplete or misleading totals as precise measures of productivity.

### 5.2 Foundational quality requirements

These are not optional polish; the central loop depends on them.

- Local-first storage and clear user ownership of data.
- Reliable timer persistence and recovery after unexpected shutdown.
- Correct handling of pauses, interruptions, midnight boundaries, and overlapping plans.
- Clear distinction between planned time, elapsed session time, and actual work time where the application can know it.
- Accessible controls and respect for reduced-motion preferences.

### 5.3 Candidates to defer or validate separately

Do not automatically include every existing feature or attractive idea in the MVP.

- Advanced gamification, points, streaks, and reward systems.
- Sophisticated analytics and forecasting.
- Complex recurring schedules and automation.
- Multiple specialised dashboards if one flexible representation can serve the need.
- Social features and competition.
- Elaborate break coaching or wellness functionality.

Calendar, list, and Kanban views should be evaluated as different ways to work with the same underlying task and schedule model. They do not necessarily need to ship together. The calendar answers when work is planned; Kanban answers what stage it is in; a list supports quick capture and scanning.

The floating pill and tray behaviour should be assessed as part of the desktop interaction and timer-reliability requirements.

## 6. Domain concepts that must remain distinct

| Concept | Meaning |
|---|---|
| Project | A grouping of related work |
| Task | Something the user intends to accomplish |
| Activity | A category or kind of work, if it is useful independently of a task |
| Daily focus | The work the user chooses to emphasise today |
| Priority | Optional relative importance |
| Scheduled date | The date the user intends to work on a task |
| Deadline | The date/time by which an outcome is genuinely due |
| Timebox | A plan to allocate time to work, with or without a fixed start |
| Session | A record of time actually tracked |
| Reflection | Interpretation of planned and actual information to guide a next decision |

A key unresolved modelling question is whether an activity is a timer target in its own right or a classification that can be attached to a task session. The current implementation's one-session-to-one-task relationship may constrain the latter. Resolve this before finalising the data model.

## 7. Workflow validation scenarios

Test the product model on paper before building the screens or database around it.

1. **Finishes early:** A 2-hour block takes 1 hour 45 minutes. What is recorded, and how is the unused planned time represented?
2. **Runs over:** A 2-hour block takes 2 hours 40 minutes. The actual time must remain truthful; the plan should be adjustable without framing the overrun as failure.
3. **Flexible allocation:** The user wants to spend 90 minutes on a task but cannot choose a start time yet.
4. **Multiple blocks:** A task needs two separate work periods in one day.
5. **Interruption:** The user pauses or is interrupted and resumes later. The record must not invent continuous work.
6. **Missed plan:** A task scheduled for yesterday was not done, but its actual deadline is next week.
7. **Overdue task:** A genuine deadline has passed. The interface should distinguish this from merely missing a planned work block.
8. **Changing focus:** The user changes the day's main focus. Existing commitments and tracked sessions must remain intact.
9. **Irregular day:** The user has interruptions and responsibilities that make fixed scheduling unrealistic.
10. **Restart/recovery:** The application or machine closes while a timer is active. The user must be able to understand and resolve the recovered state.

For every scenario specify: user intent, state before, user action, persisted data, visible result, available next actions, and failure cases.

## 8. Success criteria for the first usable version

Avoid defining success as more hours tracked or more tasks completed at any cost.

The MVP should be evaluated on whether users can:

- Capture work without substantial setup.
- Identify a sensible next task or daily focus.
- Make a realistic fixed or flexible time allocation.
- Trust the recorded session history.
- Understand the difference between intended and actual time.
- Recover from a disrupted plan without abandoning the tool.
- Use the resulting reflection to make a better subsequent plan.

These should be tested with representative users and real or realistic workflows. Establish measurable thresholds only after baseline testing; do not invent targets in advance.

## 9. Decisions and open questions

| Decision | Current position | Status |
|---|---|---|
| Product philosophy | User-led, local-first, humane, low-friction | Direction established |
| Daily focus | User-selected focus first; optional suggestions later | Working direction |
| Priority | Optional, not required for every task | Working direction |
| Timeboxing | Hybrid fixed and flexible allocations | Working direction |
| Overruns | Record actual time honestly; allow adjustment | Working direction |
| Recovery | Non-shaming, user-controlled, no forced backlog cleanup | Working direction |
| Initial audience | Students, knowledge workers, irregular schedules are candidates | Open |
| Product centre of gravity | Time-awareness with planning support is the current hypothesis | Open |
| Calendar/List/Kanban | Potential views over shared underlying data | Open |
| Activity model | Independent timer target or session classification | Open |
| MVP analytics | Daily/weekly planned-versus-actual reflection proposed | Needs validation |
| Gamification | Defer until target behaviour and risks are understood | Proposed |

## 10. Recommended next steps

1. **Choose the initial audience to investigate.** Interview or walk through workflows with people in the candidate groups; do not assume the same model fits all of them.
2. **Validate the primary problem.** Determine whether the strongest pain is choosing work, allocating time, tracking actual time, or recovering from disrupted plans.
3. **Complete targeted research.** Prioritise time estimation/timeboxing, planning, personal informatics, task resumption, and motivation.
4. **Conduct competitive analysis.** Compare real workflows rather than just feature checklists.
5. **Walk through the ten scenarios.** Record edge cases and unresolved state transitions.
6. **Refine the domain model.** Only then finalise the specifications in issues #6, #7, and #8.
7. **Plan implementation by dependency.** Keep timer reliability and data integrity in parallel because planned-versus-actual insights are worthless if session records cannot be trusted.

### Related GitHub issues

- [#5 — Comprehensive, read-only critique of Cadence](https://github.com/Michael-cmd-sys/cadence/issues/5)
- [#6 — Define the task scheduling and timeboxing model](https://github.com/Michael-cmd-sys/cadence/issues/6)
- [#7 — Specify the Today screen and non-shaming recovery experience](https://github.com/Michael-cmd-sys/cadence/issues/7)
- [#8 — Define planned-versus-actual time reflection and insights](https://github.com/Michael-cmd-sys/cadence/issues/8)

---

## Working principle

**Cadence should help people make better decisions about their time, not make them feel that every minute must be accounted for.**

When evidence is weak or user needs differ, preserve the uncertainty and validate the workflow rather than hard-coding an assumption into the product or its data model.
