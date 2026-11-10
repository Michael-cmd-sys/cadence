# Cadence

Cadence is a quiet, local-first way to keep everyday plans and the time they
take. Use it for work, errands, learning, home projects, or routines you want to
make room for. There is no account, required schedule, or streak to maintain.

## A simple way to use it

1. On **Today**, add the next thing you need to do. If it has several related
   steps, make a project, add the main task, then add smaller steps beneath it.
2. Press the play button when you begin. Pause if you step away; finish when
   you are done. The live clock stays in the app shell and floating pill, and
   Cadence keeps each session with its task and project.
3. Mark a task complete when it is finished. Its tracked time stays in the
   history.
4. On **Activities**, add reusable labels such as reading, walking, cooking,
   errands, or calling a friend. Start the same activity each time you do it;
   Cadence groups those sessions together.
5. Open **Take a quiet minute** from Activities for six slow, guided breaths.
   It is optional, and you can stop at any time.

After 75 minutes of active tracking on a task, the floating pill offers a quiet
pause. **Breathe** pauses the task timer and opens the guide; **Later · 30m**
reschedules the prompt. Cadence does not monitor keyboard or mouse activity,
and the prompt never forces a break.

Today shows the time logged during the current day. Task and activity rows
show their total tracked time across sessions. Projects collect the time from
their tasks.

## Your data

Projects, tasks, activities, and sessions are stored in Cadence’s local SQLite
database. Closing the main window leaves Cadence in the system tray so the
floating timer can keep running. Choose **Quit** from the tray menu to close
the app.

## Why Cadence is quiet

Cadence is designed around low-friction capture, gentle time awareness, and
room for uninterrupted work. Break prompts should be easy to dismiss and
should never frame an untracked day as a failure. See the
[research library](docs/research/README.md) for the evidence and design
decisions behind the app.

## Releases

Use Conventional Commits (`feat:`, `fix:`, `perf:`, and `BREAKING CHANGE:`).
Release Please opens or updates a release pull request on `main`; merging it
updates the changelog, Cargo version, app manifests, lockfile and Git tag together.
Routine `chore:` commits do not change the app version under semantic
versioning. The app version is kept in sync across Cargo, Tauri and package
manifests by the release workflow.

Enable **Allow GitHub Actions to create and approve pull requests** in the
repository's Actions settings so the workflow can open its release pull request.

The empty-state artwork is from [unDraw](https://undraw.co), recolored to
Cadence's amber accent: [To Do App](https://undraw.co/illustration/to-do-app_esjl)
and [Activity tracker](https://undraw.co/illustration/activity-tracker_3o6r).
