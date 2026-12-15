<script lang="ts">
  import type { TimeEntry } from '../../shared/types'
  import { app } from '../state.svelte'
  import { formatClock, formatDay, formatTime } from '../format'
  import EntryForm from './EntryForm.svelte'

  let { entry }: { entry: TimeEntry } = $props()

  let editing = $state(false)

  const running = $derived(entry.endedAt === null)
  const ms = $derived(Math.max(0, (entry.endedAt ?? app.now) - entry.startedAt))

  async function save(startedAt: number, endedAt: number | null) {
    await app.updateEntry(entry.id, startedAt, endedAt)
    if (!app.error) editing = false
  }
</script>

{#if editing}
  <EntryForm startedAt={entry.startedAt} endedAt={entry.endedAt} onsave={save} oncancel={() => (editing = false)} />
{:else}
  <div class={['group relative flex items-center gap-2 py-1.5 whitespace-nowrap border-t border-base-content/10 text-[13px]', running && 'text-success']} data-testid="entry-row">
    <span class="shrink-0 opacity-60">{formatDay(entry.startedAt, app.now)}</span>
    <span class="flex-1 min-w-0 truncate tabular-nums" data-testid="entry-range">
      {formatTime(entry.startedAt)} – {entry.endedAt === null ? 'now' : formatTime(entry.endedAt)}
    </span>
    <span class="shrink-0 tabular-nums font-medium" data-testid="entry-duration">{formatClock(ms)}</span>
    <div class="absolute inset-y-0 right-0 hidden group-hover:flex items-center gap-0.5 pl-3 bg-linear-to-r from-transparent to-base-200 to-25%">
      <button class="btn btn-ghost btn-xs btn-square opacity-70" title="Edit" data-testid="entry-edit" onclick={() => (editing = true)}>
        <i class="ph ph-pencil-simple text-base"></i>
      </button>
      <button class="btn btn-ghost btn-xs btn-square opacity-70 text-error" title="Delete" data-testid="entry-delete" onclick={() => app.deleteEntry(entry.id)}>
        <i class="ph ph-trash text-base"></i>
      </button>
    </div>
  </div>
{/if}
