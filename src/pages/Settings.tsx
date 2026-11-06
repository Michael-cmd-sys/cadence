function Settings() {
  return (
    <section class="max-w-[52ch]">
      <h1 class="text-[15px] font-semibold text-ink">Settings</h1>

      <section class="mt-8">
        <div class="text-[12px] font-medium text-ink-3">Data</div>
        <p class="mt-2 text-[13px] leading-relaxed text-ink-2">
          Cadence is local-first: your tasks and sessions live in a database on
          this machine and never leave it.
        </p>
      </section>

      <section class="mt-6">
        <div class="text-[12px] font-medium text-ink-3">Window</div>
        <p class="mt-2 text-[13px] leading-relaxed text-ink-2">
          Closing the window keeps the timer and the floating pill running in
          the tray. Quit lives in the tray menu.
        </p>
      </section>

      <p class="mt-10 font-mono text-[11px] text-ink-3">Version 0.2.0</p>
    </section>
  );
}

export default Settings;
