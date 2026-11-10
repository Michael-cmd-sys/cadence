import { Show, createSignal } from "solid-js";
import IconArchive from "~icons/lucide/archive";
import IconCheck from "~icons/lucide/check";
import IconPlay from "~icons/lucide/play";
import type { ItemRow as Item } from "../tasks";
import { humanDuration } from "../timer";

export default function ItemRow(props: {
  item: Item;
  seconds: number;
  running: boolean;
  active?: boolean;
  onStart: () => void;
  onComplete?: (completed: boolean) => void;
  onArchive?: () => void;
  showProject?: boolean;
}) {
  const [confirmingArchive, setConfirmingArchive] = createSignal(false);

  return (
    <div
      class={`group flex min-h-12 items-center gap-3 border-b border-line px-1 transition-colors ${
        props.item.is_completed ? "text-ink-3" : "text-ink"
      }`}
    >
      <Show when={props.item.kind === "task"}>
        <button
          class={`flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim ${
            props.item.is_completed
              ? "border-accent bg-accent text-on-accent"
              : "border-line-strong text-transparent hover:border-accent-dim hover:text-ink-3"
          }`}
          onClick={() => props.onComplete?.(!props.item.is_completed)}
          aria-label={props.item.is_completed ? `Reopen ${props.item.name}` : `Complete ${props.item.name}`}
          title={props.active ? "Finish the timer before completing this task" : props.item.is_completed ? "Reopen task" : "Mark complete"}
          disabled={props.active}
        >
          <IconCheck width={12} height={12} strokeWidth={2.2} />
        </button>
      </Show>
      <span class={`min-w-0 flex-1 truncate text-[13.5px] ${props.item.is_completed ? "line-through" : ""}`}>
        {props.item.name}
      </span>
      <Show when={props.showProject && props.item.project_name}>
        <span class="max-w-28 truncate rounded bg-white/5 px-1.5 py-0.5 text-[10.5px] text-ink-3">
          {props.item.project_name}
        </span>
      </Show>
      <span class="w-12 shrink-0 text-right font-mono text-[12px] text-ink-3" title={`${humanDuration(props.seconds)} tracked total`}>
        {humanDuration(props.seconds)}
      </span>
      <Show when={props.onArchive}>
        <button
          class={`h-7 shrink-0 rounded px-1.5 text-[10px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim disabled:opacity-35 ${confirmingArchive() ? "text-fault opacity-100" : "text-ink-3 opacity-0 hover:bg-white/6 hover:text-ink-2 group-hover:opacity-100 focus-visible:opacity-100"}`}
          onClick={() => {
            if (confirmingArchive()) props.onArchive?.();
            else setConfirmingArchive(true);
          }}
          onBlur={() => setConfirmingArchive(false)}
          disabled={props.active}
          aria-label={confirmingArchive() ? `Confirm archive ${props.item.name}` : `Archive ${props.item.name}`}
          title={props.active ? "Finish the timer before archiving" : "Archive"}
        >
          <Show when={confirmingArchive()} fallback={<IconArchive width={13} height={13} />}>
            Archive?
          </Show>
        </button>
      </Show>
      <button
        class={`flex size-7 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-dim ${
          props.running
            ? "text-accent"
            : "text-ink-3 opacity-0 hover:bg-white/6 hover:text-ink group-hover:opacity-100 focus-visible:opacity-100"
        }`}
        onClick={props.onStart}
        aria-label={props.running ? `Timing ${props.item.name}` : props.item.is_completed ? `Reopen ${props.item.name} before timing` : `Start timing ${props.item.name}`}
        title={props.running ? "Currently timing" : props.item.is_completed ? "Reopen this task before timing it" : "Start timer"}
        disabled={props.running || props.item.is_completed}
      >
        <Show when={props.running} fallback={<IconPlay width={13} height={13} fill="currentColor" />}>
          <span class="breathe size-2 rounded-full bg-accent" />
        </Show>
      </button>
    </div>
  );
}
