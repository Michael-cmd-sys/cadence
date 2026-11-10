import IconDatabase from "~icons/lucide/database";
import IconMonitor from "~icons/lucide/monitor";
import IconShield from "~icons/lucide/shield-check";
import IconTimer from "~icons/lucide/timer";
import packageJson from "../../package.json";

function Settings() {
  return (
    <section class="w-full max-w-5xl">
      <header class="mb-7 border-b border-line pb-5">
        <p class="text-[13px] text-ink-3">Your app</p>
        <h1 class="mt-1 text-[30px] font-semibold tracking-[-0.03em] text-ink">Settings</h1>
      </header>

      <div class="grid gap-x-16 md:grid-cols-2">
      <section class="border-b border-line py-6">
        <div class="flex gap-3">
          <IconShield class="mt-0.5 shrink-0 text-ink-3" width={18} height={18} />
          <div>
            <h2 class="text-[16px] font-medium text-ink">Your time belongs to you</h2>
            <p class="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
              Projects, activities, and timer records are stored on this device. Cadence does not need an account and does not send your plans anywhere.
            </p>
          </div>
        </div>
      </section>

      <section class="border-b border-line py-6">
        <div class="flex gap-3">
          <IconDatabase class="mt-0.5 shrink-0 text-ink-3" width={18} height={18} />
          <div>
            <h2 class="text-[16px] font-medium text-ink">Your local records</h2>
            <p class="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
              Cadence keeps a running history so you can see how your time adds up. Your records remain in the local app database.
            </p>
          </div>
        </div>
      </section>

      <section class="border-b border-line py-6">
        <div class="flex gap-3">
          <IconTimer class="mt-0.5 shrink-0 text-ink-3" width={18} height={18} />
          <div>
            <h2 class="text-[16px] font-medium text-ink">A pause, when you want one</h2>
            <p class="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
              After 75 minutes of active time on a task, the pill offers a quiet pause. Choose Breathe to pause the timer and open the guide, or defer for 30 minutes. Cadence does not monitor keyboard or mouse activity.
            </p>
          </div>
        </div>
      </section>

      <section class="border-b border-line py-6">
        <div class="flex gap-3">
          <IconMonitor class="mt-0.5 shrink-0 text-ink-3" width={18} height={18} />
          <div>
            <h2 class="text-[16px] font-medium text-ink">The little timer at the top</h2>
            <p class="mt-2 max-w-[48ch] text-[14px] leading-relaxed text-ink-2">
              Closing this window leaves Cadence in the system tray, so a running timer can finish quietly. Choose Quit from the tray menu when you want to close the app completely.
            </p>
          </div>
        </div>
      </section>
      </div>

      <p class="mt-8 font-mono text-[12px] text-ink-3">Cadence {packageJson.version}</p>
    </section>
  );
}

export default Settings;
