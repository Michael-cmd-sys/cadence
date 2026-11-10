import IconDatabase from "~icons/lucide/database";
import IconMonitor from "~icons/lucide/monitor";
import IconShield from "~icons/lucide/shield-check";
import IconTimer from "~icons/lucide/timer";
import packageJson from "../../package.json";

function Settings() {
  return (
    <section class="mx-auto max-w-3xl">
      <header class="mb-8">
        <p class="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">App preferences</p>
        <h1 class="mt-1 text-[25px] font-semibold tracking-[-0.025em] text-ink">Settings</h1>
      </header>

      <section class="border-t border-line py-5">
        <div class="flex gap-3">
          <IconShield class="mt-0.5 shrink-0 text-ink-3" width={16} height={16} />
          <div>
            <h2 class="text-[13px] font-medium text-ink">Your time belongs to you</h2>
            <p class="mt-1 max-w-[62ch] text-[12px] leading-relaxed text-ink-2">
              Projects, activities, and timer records are stored on this device. Cadence does not need an account and does not send your plans anywhere.
            </p>
          </div>
        </div>
      </section>

      <section class="border-t border-line py-5">
        <div class="flex gap-3">
          <IconDatabase class="mt-0.5 shrink-0 text-ink-3" width={16} height={16} />
          <div>
            <h2 class="text-[13px] font-medium text-ink">Your local records</h2>
            <p class="mt-1 max-w-[62ch] text-[12px] leading-relaxed text-ink-2">
              Cadence keeps a running history so you can see how your time adds up. Your records remain in the local app database.
            </p>
          </div>
        </div>
      </section>

      <section class="border-t border-line py-5">
        <div class="flex gap-3">
          <IconTimer class="mt-0.5 shrink-0 text-ink-3" width={16} height={16} />
          <div>
            <h2 class="text-[13px] font-medium text-ink">A pause, when you want one</h2>
            <p class="mt-1 max-w-[62ch] text-[12px] leading-relaxed text-ink-2">
              After 75 minutes of active time on a task, the pill offers a quiet pause. Choose Breathe to pause the timer and open the guide, or defer for 30 minutes. Cadence does not monitor keyboard or mouse activity.
            </p>
          </div>
        </div>
      </section>

      <section class="border-y border-line py-5">
        <div class="flex gap-3">
          <IconMonitor class="mt-0.5 shrink-0 text-ink-3" width={16} height={16} />
          <div>
            <h2 class="text-[13px] font-medium text-ink">The little timer at the top</h2>
            <p class="mt-1 max-w-[62ch] text-[12px] leading-relaxed text-ink-2">
              Closing this window leaves Cadence in the system tray, so a running timer can finish quietly. Choose Quit from the tray menu when you want to close the app completely.
            </p>
          </div>
        </div>
      </section>

      <p class="mt-8 font-mono text-[10.5px] text-ink-3">Cadence {packageJson.version}</p>
    </section>
  );
}

export default Settings;
