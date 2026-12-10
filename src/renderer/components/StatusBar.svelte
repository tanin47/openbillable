<script lang="ts">
  import { app } from '../state.svelte'
  import { formatClock, formatHours } from '../format'

  const task = $derived(app.runningTask)
  const project = $derived(app.project(task?.projectId ?? null))
</script>

<footer class="h-7 shrink-0 flex items-center gap-4 px-3 bg-base-300 border-t border-base-content/10 text-xs" data-testid="status-bar">
  {#if app.running && task}
    <div class="flex items-center gap-2 min-w-0" data-testid="running-timer">
      <span class="size-2 shrink-0 rounded-full bg-success"></span>
      <button class="truncate hover:underline" data-testid="running-task" onclick={() => app.select(task)}>{task.title}</button>
      {#if project}
        <span class="shrink-0 opacity-50 flex items-center gap-1.5">
          <span class="size-2 rounded-sm" style:background={project.color}></span>{project.name}
        </span>
      {/if}
      <span class="shrink-0 tabular-nums font-semibold text-success" data-testid="running-clock">{formatClock(app.runningMs)}</span>
      <button class="btn btn-ghost btn-xs btn-square shrink-0 text-error" title="Stop timer" data-testid="stop-running" onclick={() => app.stopTimer()}>
        <i class="ph ph-stop text-sm"></i>
      </button>
    </div>
  {:else}
    <div class="flex items-center gap-1.5 opacity-50" data-testid="no-timer">
      <i class="ph ph-timer text-sm"></i>No timer running
    </div>
  {/if}
  <div class="ml-auto shrink-0 flex items-center gap-1.5 opacity-70">
    <i class="ph ph-calendar-blank text-sm"></i>This week
    <span class="tabular-nums font-semibold" data-testid="week-total">{formatHours(app.weekMs)}</span>
  </div>
</footer>
