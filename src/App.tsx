import { For, Show } from "solid-js";
import { useLocation, type RouteSectionProps } from "@solidjs/router";
import { paths } from "./router";
import { IconBreathe, IconSettings, IconToday } from "./icons";

export default function App(props: RouteSectionProps) {
  const location = useLocation();
  const navItems = [
    { href: paths(), label: "Today", Icon: IconToday },
    { href: paths.breathe, label: "Breathe", Icon: IconBreathe },
    { href: paths.settings, label: "Settings", Icon: IconSettings },
  ];

  return (
    <div class="flex h-screen">
      <aside class="flex w-50 shrink-0 flex-col border-r border-line px-3 py-4">
        <a
          href={paths()}
          class="flex items-center gap-2 rounded-lg px-2 pb-7 text-[15px] font-semibold tracking-[-0.01em] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim"
        >
          <span class="size-2 rounded-full bg-accent" aria-hidden="true" />
          Cadence
        </a>
        <nav class="flex flex-col gap-0.5" aria-label="Primary">
          <For each={navItems}>
            {(item) => {
              const active = () => location.pathname === item.href;
              return (
                <a
                  href={item.href}
                  class={`relative flex items-center gap-2.5 rounded-lg px-2.5 py-1.75 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim ${
                    active()
                      ? "bg-white/6 text-ink"
                      : "text-ink-3 hover:bg-white/4 hover:text-ink-2"
                  }`}
                  aria-current={active() ? "page" : undefined}
                >
                  <Show when={active()}>
                    <span
                      class="absolute top-2 bottom-2 -left-3 w-0.5 rounded-full bg-accent"
                      aria-hidden="true"
                    />
                  </Show>
                  <item.Icon />
                  {item.label}
                </a>
              );
            }}
          </For>
        </nav>
        <div class="mt-auto px-2.5 font-mono text-[11px] text-ink-3">
          v0.2.0
        </div>
      </aside>
      <main class="min-w-0 flex-1 overflow-y-auto px-8 py-6">
        {props.children}
      </main>
    </div>
  );
}
