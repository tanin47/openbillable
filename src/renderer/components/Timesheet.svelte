<script lang="ts">
  import { app } from '../state.svelte'
  import { formatHours } from '../format'

  const rows = $derived(
    app.tasks
      .map((task) => ({ task, ms: app.taskMs(task) }))
      .filter((r) => r.ms > 0)
      .sort((a, b) => b.ms - a.ms || a.task.title.localeCompare(b.task.title)),
  )
  const totalMs = $derived(rows.reduce((sum, r) => sum + r.ms, 0))
</script>

<div class="p-3 max-w-4xl">
  <div class="flex items-center gap-3">
    <h1 class="text-xl font-semibold" data-testid="view-title">Timesheet</h1>
    {#if rows.length}
      <span class="text-xs opacity-50 tabular-nums" data-testid="timesheet-total">{formatHours(totalMs)}</span>
    {/if}
  </div>

  {#if rows.length}
    <table class="table table-sm mt-4 table-fixed" data-testid="timesheet">
      <thead>
        <tr class="text-xs opacity-60">
          <th>Task</th>
          <th class="w-1/4">Project</th>
          <th class="w-32 text-right">Time spent</th>
        </tr>
      </thead>
      <tbody>
        {#each rows as { task, ms } (task.id)}
          {@const project = app.project(task.projectId)}
          {@const running = app.running?.taskId === task.id}
          <tr class="hover:bg-base-200 text-[13px]" data-testid="timesheet-row" data-title={task.title}>
            <td>
              <button class="flex items-center gap-2 min-w-0 max-w-full text-left cursor-pointer" data-testid="timesheet-task" onclick={() => app.select(task)}>
                {#if task.doneAt}<i class="ph ph-check-circle text-base opacity-60 shrink-0"></i>{/if}
                <span class="truncate">{task.title}</span>
              </button>
            </td>
            <td>
              {#if project}
                <span class="flex items-center gap-2 min-w-0 opacity-70">
                  <span class="size-2.5 rounded-sm shrink-0" style:background={project.color}></span><span class="truncate">{project.name}</span>
                </span>
              {/if}
            </td>
            <td class={['text-right tabular-nums whitespace-nowrap', running ? 'text-success' : 'opacity-70']} data-testid="timesheet-time">{formatHours(ms)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <div class="py-16 flex flex-col items-center gap-2 text-[13px] opacity-40" data-testid="no-timesheet">
      <i class="ph ph-clock text-4xl"></i>
      No time tracked yet
    </div>
  {/if}
</div>
