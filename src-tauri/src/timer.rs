use std::time::Instant;

const BREAK_INTERVAL_SECS: u64 = 75 * 60;
const BREAK_DEFER_SECS: u64 = 30 * 60;

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum TimerStatus {
    Idle,
    Running,
    Paused,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct Snapshot {
    pub status: TimerStatus,
    pub elapsed_secs: u64,
    pub task_id: Option<i64>,
    pub task_name: Option<String>,
    pub break_due: bool,
}

#[derive(Debug)]
enum BreakPrompt {
    Off,
    Waiting { at_elapsed_secs: u64 },
    Due,
}

/// A live face: `Running` is the only state with a clock anchor, `Paused`
/// only carries folded work. Invalid combinations are unrepresentable.
#[derive(Debug)]
enum Phase {
    Idle,
    Running {
        started_at: Instant,
        accumulated_secs: u64,
    },
    Paused {
        accumulated_secs: u64,
    },
}

#[derive(Debug)]
pub struct OpenSession {
    pub id: i64,
    pub task_id: i64,
    pub task_name: String,
}

/// Timer core: a phase plus, optionally, an open session row. The last task
/// survives `stop` so the next start resumes the same task with a fresh row.
#[derive(Debug)]
pub struct Timer {
    phase: Phase,
    session: Option<OpenSession>,
    last_task: Option<(i64, String)>,
    break_prompt: BreakPrompt,
}

impl Default for Timer {
    fn default() -> Self {
        Self {
            phase: Phase::Idle,
            session: None,
            last_task: None,
            break_prompt: BreakPrompt::Off,
        }
    }
}

impl Timer {
    pub fn snapshot(&self, now: Instant) -> Snapshot {
        let (status, elapsed_secs) = match &self.phase {
            Phase::Idle => (TimerStatus::Idle, 0),
            Phase::Running {
                started_at,
                accumulated_secs,
            } => (
                TimerStatus::Running,
                accumulated_secs + now.saturating_duration_since(*started_at).as_secs(),
            ),
            Phase::Paused { accumulated_secs } => (TimerStatus::Paused, *accumulated_secs),
        };
        Snapshot {
            status,
            elapsed_secs,
            task_id: self.last_task.as_ref().map(|(id, _)| *id),
            task_name: self.last_task.as_ref().map(|(_, name)| name.clone()),
            break_due: matches!(self.break_prompt, BreakPrompt::Due),
        }
    }

    pub fn is_running(&self) -> bool {
        matches!(self.phase, Phase::Running { .. })
    }

    pub fn open_session_id(&self) -> Option<i64> {
        self.session.as_ref().map(|s| s.id)
    }

    pub fn open_task_id(&self) -> Option<i64> {
        self.session.as_ref().map(|s| s.task_id)
    }

    pub fn last_task_id(&self) -> Option<i64> {
        self.last_task.as_ref().map(|(id, _)| *id)
    }

    /// Resume or begin running. `adopt` installs a freshly opened session row
    /// and discards any accumulated taskless time.
    pub fn start(&mut self, now: Instant, adopt: Option<OpenSession>) {
        if let Some(session) = adopt {
            self.phase = Phase::Idle;
            self.last_task = Some((session.task_id, session.task_name.clone()));
            self.session = Some(session);
            self.break_prompt = BreakPrompt::Waiting {
                at_elapsed_secs: BREAK_INTERVAL_SECS,
            };
        }
        self.run(now);
    }

    pub fn set_break_eligible(&mut self, eligible: bool) {
        if !eligible {
            self.break_prompt = BreakPrompt::Off;
        }
    }

    pub fn pause(&mut self, now: Instant) {
        if let Phase::Running {
            started_at,
            accumulated_secs,
        } = self.phase
        {
            self.phase = Phase::Paused {
                accumulated_secs: accumulated_secs
                    + now.saturating_duration_since(started_at).as_secs(),
            };
        }
    }

    /// Finalize: returns (session id, worked secs) when an open session
    /// closes; worked secs exclude paused time.
    pub fn stop(&mut self, now: Instant) -> Option<(i64, u64)> {
        let worked_secs = match std::mem::replace(&mut self.phase, Phase::Idle) {
            Phase::Idle => 0,
            Phase::Running {
                started_at,
                accumulated_secs,
            } => accumulated_secs + now.saturating_duration_since(started_at).as_secs(),
            Phase::Paused { accumulated_secs } => accumulated_secs,
        };
        let session = self.session.take();
        if session.is_some() {
            self.break_prompt = BreakPrompt::Off;
        }
        session.map(|s| (s.id, worked_secs))
    }

    pub fn check_break_prompt(&mut self, now: Instant) -> bool {
        if !self.is_running() {
            return false;
        }
        let elapsed = self.snapshot(now).elapsed_secs;
        if matches!(self.break_prompt, BreakPrompt::Waiting { at_elapsed_secs } if elapsed >= at_elapsed_secs)
        {
            self.break_prompt = BreakPrompt::Due;
            return true;
        }
        false
    }

    pub fn defer_break_prompt(&mut self, now: Instant) -> Result<(), String> {
        if !matches!(self.break_prompt, BreakPrompt::Due) {
            return Err("There is no break prompt to defer.".into());
        }
        self.break_prompt = BreakPrompt::Waiting {
            at_elapsed_secs: self.snapshot(now).elapsed_secs + BREAK_DEFER_SECS,
        };
        Ok(())
    }

    pub fn take_break(&mut self, now: Instant) -> Result<(), String> {
        if !matches!(self.break_prompt, BreakPrompt::Due) {
            return Err("There is no break prompt to accept.".into());
        }
        self.pause(now);
        self.break_prompt = BreakPrompt::Waiting {
            at_elapsed_secs: self.snapshot(now).elapsed_secs + BREAK_INTERVAL_SECS,
        };
        Ok(())
    }

    fn run(&mut self, now: Instant) {
        if self.is_running() {
            return;
        }
        self.phase = match self.phase {
            Phase::Idle => Phase::Running {
                started_at: now,
                accumulated_secs: 0,
            },
            Phase::Paused { accumulated_secs } => Phase::Running {
                started_at: now,
                accumulated_secs,
            },
            Phase::Running { .. } => unreachable!(),
        };
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    struct Fixture {
        t0: Instant,
    }

    impl Fixture {
        fn new() -> Self {
            Self { t0: Instant::now() }
        }
        fn at(&self, secs: u64) -> Instant {
            self.t0 + Duration::from_secs(secs)
        }
        fn session(id: i64, task_id: i64) -> OpenSession {
            OpenSession {
                id,
                task_id,
                task_name: format!("task {task_id}"),
            }
        }
    }

    #[test]
    fn start_from_idle_begins_at_zero_with_task() {
        let f = Fixture::new();
        let mut t = Timer::default();
        t.start(f.at(0), Some(Fixture::session(7, 1)));
        let snap = t.snapshot(f.at(0));
        assert_eq!(snap.status, TimerStatus::Running);
        assert_eq!(snap.elapsed_secs, 0);
        assert_eq!(snap.task_id, Some(1));
        assert_eq!(snap.task_name.as_deref(), Some("task 1"));
    }

    #[test]
    fn pause_folds_current_run_into_accumulated() {
        let f = Fixture::new();
        let mut t = Timer::default();
        t.start(f.at(0), Some(Fixture::session(7, 1)));
        t.pause(f.at(10));
        let snap = t.snapshot(f.at(10));
        assert_eq!(snap.status, TimerStatus::Paused);
        assert_eq!(snap.elapsed_secs, 10);
    }

    #[test]
    fn resume_keeps_accumulated_time() {
        let f = Fixture::new();
        let mut t = Timer::default();
        t.start(f.at(0), Some(Fixture::session(7, 1)));
        t.pause(f.at(10));
        t.start(f.at(25), None);
        let snap = t.snapshot(f.at(30));
        assert_eq!(snap.status, TimerStatus::Running);
        assert_eq!(snap.elapsed_secs, 15);
    }

    #[test]
    fn stop_closes_session_once_excluding_paused_time() {
        let f = Fixture::new();
        let mut t = Timer::default();
        t.start(f.at(0), Some(Fixture::session(7, 1)));
        t.pause(f.at(10));
        t.start(f.at(20), None);
        assert_eq!(t.stop(f.at(40)), Some((7, 30)));
        assert_eq!(t.snapshot(f.at(40)).status, TimerStatus::Idle);
        assert_eq!(t.stop(f.at(40)), None);
        assert_eq!(t.last_task_id(), Some(1));
    }

    #[test]
    fn adopting_a_session_discards_taskless_time() {
        let f = Fixture::new();
        let mut t = Timer::default();
        t.start(f.at(0), None);
        t.pause(f.at(10));
        t.start(f.at(20), Some(Fixture::session(8, 2)));
        let snap = t.snapshot(f.at(20));
        assert_eq!(snap.elapsed_secs, 0);
        assert_eq!(snap.task_id, Some(2));
    }

    #[test]
    fn stop_without_session_returns_none() {
        let f = Fixture::new();
        let mut t = Timer::default();
        assert_eq!(t.stop(f.at(0)), None);
        assert_eq!(t.snapshot(f.at(0)).elapsed_secs, 0);
    }

    #[test]
    fn pause_when_idle_is_a_noop() {
        let f = Fixture::new();
        let mut t = Timer::default();
        t.pause(f.at(5));
        let snap = t.snapshot(f.at(5));
        assert_eq!(snap.status, TimerStatus::Idle);
        assert_eq!(snap.elapsed_secs, 0);
    }

    #[test]
    fn start_while_running_is_a_noop() {
        let f = Fixture::new();
        let mut t = Timer::default();
        t.start(f.at(0), Some(Fixture::session(7, 1)));
        t.start(f.at(5), None);
        let snap = t.snapshot(f.at(10));
        assert_eq!(snap.elapsed_secs, 10);
        assert_eq!(t.open_session_id(), Some(7));
    }
}
