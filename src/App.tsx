import { For, Show, onCleanup } from "solid-js";
import { useLocation, useNavigate, type RouteSectionProps } from "@solidjs/router";
import { listen } from "@tauri-apps/api/event";
import IconActivity from "~icons/lucide/footprints";
import IconFolder from "~icons/lucide/folders";
import IconSettings from "~icons/lucide/settings-2";
import IconSunrise from "~icons/lucide/sunrise";
import ActiveSession from "./components/ActiveSession";
import { paths } from "./paths";

export default function App(props: RouteSectionProps) {
  const location = useLocation();
  const navigate = useNavigate();
  let unlisten: (() => void) | undefined;
  let disposed = false;
  void listen("break://breathe", () => navigate(paths.breathe))
    .then((stop) => { if (disposed) stop(); else unlisten = stop; })
    .catch(() => {});
  onCleanup(() => { disposed = true; unlisten?.(); });
  const navItems = [
    { href: paths.today, label: "Today", Icon: IconSunrise },
    { href: paths.projects, label: "Projects", Icon: IconFolder },
    { href: paths.activities, label: "Activities", Icon: IconActivity },
  ];

  return (
    <div class="flex h-screen bg-canvas">
      <aside class="flex w-56 shrink-0 flex-col border-r border-line px-3 py-4">
        <a
          href={paths.today}
          class="mb-9 flex items-center gap-2.5 rounded-md px-2 py-1 text-[14px] font-semibold tracking-[-0.015em] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim"
        >
          <span class="flex size-6 items-center justify-center rounded-md bg-accent/12 text-accent" aria-hidden="true">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path d="M3.5 9V7M6.5 11V5M9.5 9.5v-3M12.5 8.5v-1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
          </span>
          Cadence
        </a>

        <p class="px-2.5 pb-2 text-[10px] font-medium uppercase tracking-[0.12em] text-ink-3">
          Your day
        </p>
        <nav class="flex flex-col gap-0.5" aria-label="Main navigation">
          <For each={navItems}>
            {(item) => {
              const active = () =>
                location.pathname === item.href ||
                (item.href === paths.activities && location.pathname === paths.breathe);
              return (
                <a
                  href={item.href}
                  class={`flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim ${
                    active()
                      ? "bg-white/7 text-ink"
                      : "text-ink-3 hover:bg-white/4 hover:text-ink-2"
                  }`}
                  aria-current={active() ? "page" : "false"}
                >
                  <item.Icon width={15} height={15} stroke-width={1.8} />
                  {item.label}
                  <Show when={active()}>
                    <span class="ml-auto size-1.5 rounded-full bg-accent" aria-hidden="true" />
                  </Show>
                </a>
              );
            }}
          </For>
        </nav>

        <div class="mt-auto border-t border-line pt-3">
          <a
            href={paths.settings}
            class={`flex h-9 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim ${
              location.pathname === paths.settings
                ? "bg-white/7 text-ink"
                : "text-ink-3 hover:bg-white/4 hover:text-ink-2"
            }`}
            aria-current={location.pathname === paths.settings ? "page" : "false"}
          >
            <IconSettings width={15} height={15} stroke-width={1.8} />
            Settings
          </a>
          <p class="mt-3 px-2.5 text-[11px] leading-relaxed text-ink-3">
            Your plans and time stay on this device.
          </p>
        </div>
      </aside>

      <main class="min-w-0 flex-1 overflow-y-auto px-8 py-7 lg:px-10">
        <ActiveSession />
        {props.children}
      </main>
    </div>
  );
}
