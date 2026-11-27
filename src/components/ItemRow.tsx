import { type Accessor, Show, createSignal } from "solid-js";
import IconArchive from "~icons/lucide/archive";
import IconChevronDown from "~icons/lucide/chevron-down";
import IconListTree from "~icons/lucide/list-tree";
import IconPlay from "~icons/lucide/play";
import IconPlus from "~icons/lucide/plus";
import type { ItemRow as Item, TaskStatus } from "../tasks";
import { humanDuration } from "../timer";

export default function ItemRow(props: {
  item: Accessor<Item>;
  seconds: Accessor<number>;
  running: Accessor<boolean>;
  active?: Accessor<boolean>;
  onStart: () => void;
  onStatusChange?: (status: TaskStatus) => void;
  onArchive?: () => void;
  showProject?: boolean;
  childCount?: Accessor<number>;
  childrenOpen?: Accessor<boolean>;
  statusLocked?: Accessor<boolean>;
  startDisabled?: Accessor<boolean>;
  onToggleChildren?: () => void;
  onAddChild?: () => void;
}) {
  const [confirmingArchive, setConfirmingArchive] = createSignal(false);

  return (
    <div
      class={`group flex min-h-14 items-center gap-3 border-b border-line px-1 transition-colors ${
        props.item().status === "done" ? "text-ink-3" : "text-ink"
      }`}
    >
      <Show when={props.item().kind === "task" && props.onStatusChange}>
        <label class="sr-only" for={`status-${props.item().id}`}>Status for {props.item().name}</label>
        <select
          id={`status-${props.item().id}`}
          class={`select-chevron h-8 w-[112px] shrink-0 rounded border border-line-strong bg-raised px-2 text-[11.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${props.item().status === "in_progress" ? "text-accent" : props.item().status === "done" ? "text-ink-3" : "text-ink-2"}`}
          value={props.item().status}
          onChange={(event) => props.onStatusChange?.(event.currentTarget.value as TaskStatus)}
          disabled={props.active?.() || (props.item().status !== "done" && props.statusLocked?.())}
          title={props.active?.() ? "Pause or end the session before changing status" : props.statusLocked?.() ? "Finish the smaller steps first" : "Change task status"}
        >
          <option value="backlog">Backlog</option>
          <option value="in_progress">In progress</option>
          <option value="done">Done</option>
        </select>
      </Show>
      <span class={`min-w-0 flex-1 truncate text-[15px] ${props.item().status === "done" ? "line-through" : ""}`}>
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
        <Show when={confirmingArchive()} fallback={
          <button
            class="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded px-2 text-[12px] font-medium text-ink-2 transition-colors hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-35"
            onClick={() => setConfirmingArchive(true)}
            disabled={props.active?.()}
            aria-label={`Archive ${props.item().name}`}
            title={props.active?.() ? "Finish the timer before archiving" : "Archive this task"}
          >
            <IconArchive width={13} height={13} />
          </button>
        }>
          <div class="flex shrink-0 items-center gap-1.5 rounded border border-line-strong bg-raised px-2 py-1" role="group" aria-label={`Archive ${props.item().name}`}>
            <span class="max-w-32 text-[11px] text-ink-2">Keep its time history?</span>
            <button class="min-h-7 rounded px-2 text-[11px] text-ink-3 hover:bg-white/6 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent" onClick={() => setConfirmingArchive(false)}>Keep</button>
            <button class="min-h-7 rounded bg-fault/12 px-2 text-[11px] font-semibold text-fault hover:bg-fault/20 focus-visible:outline-2 focus-visible:outline-accent" onClick={() => props.onArchive?.()}>Archive</button>
          </div>
        </Show>
      </Show>
      <button
        class={`flex size-9 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
          props.running()
            ? "text-accent"
            : "text-ink-2 hover:bg-white/6 hover:text-ink"
        }`}
        onClick={props.onStart}
        aria-label={props.running() ? `Timing ${props.item().name}` : props.startDisabled?.() ? `Finish the smaller step before timing ${props.item().name}` : props.item().status === "done" ? `Reopen ${props.item().name} before timing` : `Start timing ${props.item().name}`}
        title={props.running() ? "Currently timing" : props.startDisabled?.() ? "Finish the active smaller step first" : props.item().status === "done" ? "Reopen this task before timing it" : "Start timer"}
        disabled={props.running() || props.startDisabled?.() || props.item().status === "done"}
      >
        <Show when={props.running()} fallback={<IconPlay width={13} height={13} fill="currentColor" />}>
          <span class="breathe size-2 rounded-full bg-accent" />
        </Show>
      </button>
    </div>
  );
}
