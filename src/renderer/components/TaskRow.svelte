<script lang="ts">
  import type { Task } from '../../shared/types'
  import { app } from '../state.svelte'
  import { formatDateRange, formatDueDate, isOverdue } from '../format'

  let { task, showProject, onschedule }: { task: Task; showProject: boolean; onschedule: (anchor: HTMLElement) => void } = $props()

  const running = $derived(app.running?.taskId === task.id)
  const selected = $derived(app.selectedTaskId === task.id)
  const project = $derived(app.project(task.projectId))
  const blockers = $derived(task.blockers.filter((b) => !b.doneAt))
  const dateText = $derived(
    task.dueDate ? (task.startDate ? formatDateRange(task.startDate, task.dueDate, app.now) : formatDueDate(task.dueDate, app.now)) : '',
  )
  const overdue = $derived(!!task.dueDate && !task.doneAt && isOverdue(task.dueDate, app.now))

  function schedule(e: MouseEvent & { currentTarget: HTMLElement }) {
    e.stopPropagation()
    onschedule(e.currentTarget)
  }
</script>

<div
  class={[
    'group min-w-80 flex items-start gap-2 px-2 py-0.5 rounded-md border cursor-pointer text-xs',
    running ? 'bg-success/10 border-success/30' : selected ? 'bg-base-200 border-base-content/10' : 'border-transparent hover:bg-base-200',
  ]}
  data-testid="task-row"
  data-task-title={task.title}
  data-running={running}
  onclick={() => app.select(task)}
>
  <div class="h-6 flex items-center shrink-0">
    <input
      type="checkbox"
      class="checkbox checkbox-xs"
      checked={!!task.doneAt}
      data-testid="task-done"
      onclick={(e) => e.stopPropagation()}
      onchange={(e) => app.updateTask(task.id, { done: e.currentTarget.checked })}
    />
  </div>
  <span class={['flex-1 min-w-24 truncate leading-6', task.doneAt && 'line-through opacity-50']} title={task.title} data-testid="task-title">{task.title}</span>
  <div class="h-6 flex items-center gap-2 shrink-0 whitespace-nowrap">
    {#if blockers.length && !task.doneAt}
      <span class="badge badge-sm badge-ghost gap-1 text-warning" title={blockers.map((b) => b.text).join('\n')} data-testid="task-blocked">
        <i class="ph ph-prohibit"></i>Blocked{blockers.length > 1 ? ` · ${blockers.length}` : ''}
      </span>
    {/if}
    {#if task.subtasks.length}
      <span class="flex items-center gap-1 tabular-nums opacity-60" title="Subtasks" data-testid="task-subtasks">
        <i class="ph ph-list-checks text-sm"></i>{task.subtasks.filter((s) => s.doneAt).length}/{task.subtasks.length}
      </span>
    {/if}
    {#if task.priority && !task.doneAt}
      <i
        class={['ph ph-flag text-sm shrink-0', task.priority === 3 ? 'text-error' : task.priority === 2 ? 'text-info' : 'opacity-50']}
        title="{['', 'Low', 'Medium', 'High'][task.priority]} priority"
        data-testid="task-priority"
        data-priority={task.priority}
      ></i>
    {/if}
    {#if dateText}
      <button
        class={['flex items-center gap-1 text-xs shrink-0 tabular-nums rounded px-1 -mx-1 hover:bg-base-content/10', overdue ? 'text-error' : 'opacity-60 hover:opacity-100']}
        title="Change date"
        data-testid="task-date"
        data-overdue={overdue}
        onclick={schedule}
      >
        <i class={['ph text-sm', task.repeat ? 'ph-arrows-clockwise' : 'ph-calendar-blank']} data-testid={task.repeat ? 'task-repeat' : undefined}></i>{dateText}
      </button>
    {:else}
      <button class="btn btn-ghost btn-xs btn-square opacity-0 group-hover:opacity-60 hover:opacity-100" title="Set date" data-testid="task-set-date" onclick={schedule}>
        <i class="ph ph-calendar-blank text-sm"></i>
      </button>
    {/if}
    {#if task.invoices.length === 1}
      <button
        class="badge badge-sm badge-ghost gap-1 shrink-0 opacity-70 hover:opacity-100"
        title="Open invoice {task.invoices[0].number}"
        data-testid="task-invoice"
        onclick={(e) => {
          e.stopPropagation()
          app.show({ kind: 'invoice', invoiceId: task.invoices[0].id })
        }}
      >
        <i class="ph ph-receipt"></i>{task.invoices[0].number}
      </button>
    {:else if task.invoices.length > 1}
      <span
        class="badge badge-sm badge-ghost gap-1 shrink-0 opacity-70"
        title={task.invoices.map((i) => i.number).join(', ')}
        data-testid="task-invoice"
      >
        <i class="ph ph-receipt"></i>{task.invoices.length} invoices
      </span>
    {/if}
    {#if showProject && project}
      <span class="badge badge-sm badge-ghost gap-1.5 opacity-70" title={project.name} data-testid="task-project">
        <span class="size-2 shrink-0 rounded-sm" style:background={project.color}></span><span class="max-w-[6ch] truncate">{project.name}</span>
      </span>
    {/if}
    {#if running}
      <button class="btn btn-ghost btn-xs btn-square text-error" title="Stop timer" data-testid="task-stop" onclick={(e) => { e.stopPropagation(); app.stopTimer() }}>
        <i class="ph ph-stop text-base"></i>
      </button>
    {:else}
      <button class="btn btn-ghost btn-xs btn-square opacity-60 group-hover:opacity-100" title="Start timer" data-testid="task-start" onclick={(e) => { e.stopPropagation(); app.startTimer(task.id) }}>
        <i class="ph ph-play text-base"></i>
      </button>
    {/if}
  </div>
</div>
