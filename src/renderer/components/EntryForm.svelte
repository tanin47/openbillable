<script lang="ts">
  import { untrack } from 'svelte'
  import { fromLocalInput, toLocalInput } from '../format'

  let {
    startedAt,
    endedAt,
    onsave,
    oncancel,
  }: {
    startedAt: number
    endedAt: number | null
    onsave: (startedAt: number, endedAt: number | null) => void
    oncancel: () => void
  } = $props()

  let start = $state(untrack(() => toLocalInput(startedAt)))
  let end = $state(untrack(() => (endedAt === null ? '' : toLocalInput(endedAt))))

  const startMs = $derived(fromLocalInput(start))
  const endMs = $derived(endedAt === null ? null : fromLocalInput(end))
  const problem = $derived.by(() => {
    if (!Number.isFinite(startMs)) return 'Enter a start time'
    if (endMs === null) return startMs > Date.now() ? "Start can't be in the future" : null
    if (!Number.isFinite(endMs)) return 'Enter an end time'
    if (endMs <= startMs) return 'End must be after start'
    return null
  })

  function submit(e: SubmitEvent) {
    e.preventDefault()
    if (!problem) onsave(startMs, endMs)
  }
</script>

<form class="flex flex-col gap-2 py-2 border-t border-base-content/10" onsubmit={submit} data-testid="entry-form">
  <label class="flex items-center gap-2 text-xs opacity-80">
    <span class="w-10">Start</span>
    <input type="datetime-local" step="1" class="input input-xs flex-1" bind:value={start} data-testid="entry-start" />
  </label>
  {#if endedAt !== null}
    <label class="flex items-center gap-2 text-xs opacity-80">
      <span class="w-10">End</span>
      <input type="datetime-local" step="1" class="input input-xs flex-1" bind:value={end} data-testid="entry-end" />
    </label>
  {/if}
  {#if problem}<p class="text-xs text-error" data-testid="entry-problem">{problem}</p>{/if}
  <div class="flex justify-end gap-1">
    <button type="button" class="btn btn-ghost btn-xs" onclick={oncancel}>Cancel</button>
    <button type="submit" class="btn btn-neutral btn-xs" disabled={!!problem} data-testid="entry-save">Save</button>
  </div>
</form>
