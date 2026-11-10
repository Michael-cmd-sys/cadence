import { type Accessor, Show, createSignal } from "solid-js";
import IconArchive from "~icons/lucide/archive";
import IconCheck from "~icons/lucide/check";
import IconChevronDown from "~icons/lucide/chevron-down";
import IconListTree from "~icons/lucide/list-tree";
import IconPlay from "~icons/lucide/play";
import IconPlus from "~icons/lucide/plus";
import type { ItemRow as Item } from "../tasks";
import { humanDuration } from "../timer";

export default function ItemRow(props: {
  item: Accessor<Item>;
  seconds: Accessor<number>;
  running: Accessor<boolean>;
  active?: Accessor<boolean>;
  onStart: () => void;
  onComplete?: (completed: boolean) => void;
  onArchive?: () => void;
  showProject?: boolean;
  childCount?: Accessor<number>;
  childrenOpen?: Accessor<boolean>;
  checkboxDisabled?: Accessor<boolean>;
  startDisabled?: Accessor<boolean>;
  onToggleChildren?: () => void;
  onAddChild?: () => void;
}) {
  const [confirmingArchive, setConfirmingArchive] = createSignal(false);

  return (
    <div
      class={`group flex min-h-14 items-center gap-3 border-b border-line px-1 transition-colors ${
        props.item().is_completed ? "text-ink-3" : "text-ink"
      }`}
    >
      <Show when={props.item().kind === "task"}>
        <button
          class={`flex size-6 shrink-0 items-center justify-center rounded-full border transition-[color,background-color,border-color,transform] active:scale-90 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            props.item().is_completed
              ? "border-accent bg-accent text-on-accent"
              : "border-line-strong text-transparent hover:border-accent-dim hover:text-ink-3"
          }`}
          onClick={() => props.onComplete?.(!props.item().is_completed)}
          aria-label={props.item().is_completed ? `Reopen ${props.item().name}` : `Complete ${props.item().name}`}
          title={props.checkboxDisabled?.() ? "Finish the smaller steps first" : props.active?.() ? "Finish the timer before completing this task" : props.item().is_completed ? "Reopen task" : "Mark complete"}
          disabled={props.active?.() || props.checkboxDisabled?.()}
        >
          <IconCheck width={12} height={12} stroke-width={2.2} />
        </button>
      </Show>
      <span class={`min-w-0 flex-1 truncate text-[15px] ${props.item().is_completed ? "line-through" : ""}`}>
        {props.item().name}
      </span>
      <Show when={props.onToggleChildren}>
        <button
          class="inline-flex min-h-8 shrink-0 items-center gap-1 rounded px-2 text-[12px] text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          onClick={props.onToggleChildren}
          aria-expanded={props.childrenOpen?.() ? "true" : "false"}
          aria-label={`${props.childrenOpen?.() ? "Hide" : "Show"} smaller steps for ${props.item().name}`}
        >
          <IconListTree width={12} height={12} />
          {props.childCount?.() ?? 0}
          <IconChevronDown class={`transition-transform ${props.childrenOpen?.() ? "rotate-180" : ""}`} width={12} height={12} />
        </button>
      </Show>
      <Show when={props.onAddChild}>
        <button
          class="inline-flex min-h-8 shrink-0 items-center gap-1 rounded px-2 text-[12px] text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          onClick={props.onAddChild}
          aria-label={`Add a smaller step under ${props.item().name}`}
          title="Add a smaller step"
        >
          <IconPlus width={12} height={12} />
          Step
        </button>
      </Show>
      <Show when={props.showProject && props.item().project_name}>
        <span class="max-w-36 truncate rounded bg-white/5 px-2 py-1 text-[12px] text-ink-2">
          {props.item().project_name}
        </span>
      </Show>
      <span class="w-14 shrink-0 text-right font-mono text-[13px] text-ink-2" title={`${humanDuration(props.seconds())} tracked total`}>
        {humanDuration(props.seconds())}
      </span>
      <Show when={props.onArchive}>
        <button
          class={`min-h-8 shrink-0 rounded px-2 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-35 ${confirmingArchive() ? "text-fault" : "text-ink-2 hover:bg-white/6 hover:text-ink"}`}
          onClick={() => {
            if (confirmingArchive()) props.onArchive?.();
            else setConfirmingArchive(true);
          }}
          onBlur={() => setConfirmingArchive(false)}
          disabled={props.active?.()}
          aria-label={confirmingArchive() ? `Confirm archive ${props.item().name}` : `Archive ${props.item().name}`}
          title={props.active?.() ? "Finish the timer before archiving" : "Archive"}
        >
          <Show when={confirmingArchive()} fallback={<IconArchive width={13} height={13} />}>
            Archive?
          </Show>
        </button>
      </Show>
      <button
        class={`flex size-9 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          props.running()
            ? "text-accent"
            : "text-ink-2 hover:bg-white/6 hover:text-ink"
        }`}
        onClick={props.onStart}
        aria-label={props.running() ? `Timing ${props.item().name}` : props.startDisabled?.() ? `Finish the smaller step before timing ${props.item().name}` : props.item().is_completed ? `Reopen ${props.item().name} before timing` : `Start timing ${props.item().name}`}
        title={props.running() ? "Currently timing" : props.startDisabled?.() ? "Finish the active smaller step first" : props.item().is_completed ? "Reopen this task before timing it" : "Start timer"}
        disabled={props.running() || props.startDisabled?.() || props.item().is_completed}
      >
        <Show when={props.running()} fallback={<IconPlay width={13} height={13} fill="currentColor" />}>
          <span class="breathe size-2 rounded-full bg-accent" />
        </Show>
      </button>
    </div>
  );
}
