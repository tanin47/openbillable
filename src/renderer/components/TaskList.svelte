<script lang="ts">
  import { app, DATE_VIEWS, dateViewRange } from '../state.svelte'
  import { formatCalendarDate, formatHours, formatRate } from '../format'
  import TaskRow from './TaskRow.svelte'
  import TaskSchedule from './TaskSchedule.svelte'
  import TaskMenu from './TaskMenu.svelte'
  let title = $state('')
  let showDone = $state(false)
  let scheduling = $state<{ taskId: string; rect: DOMRect } | null>(null)

  const scheduledTask = $derived(scheduling && app.tasks.find((t) => t.id === scheduling!.taskId))
  const popoverBelow = $derived(!!scheduling && window.innerHeight - scheduling.rect.bottom > 240)

  let menu = $state<{ taskId: string; x: number; y: number } | null>(null)
  const menuTask = $derived(menu && app.tasks.find((t) => t.id === menu!.taskId))

  function openMenu(taskId: string, x: number, y: number) {
    scheduling = null
    menu = { taskId, x, y }
  }

  function schedule(taskId: string, anchor: HTMLElement) {
    scheduling = scheduling?.taskId === taskId ? null : { taskId, rect: anchor.getBoundingClientRect() }
  }

  $effect(() => {
    if (!scheduling) return
    const close = (e: Event) => {
      if (!(e.target instanceof Element && e.target.closest('[data-testid="schedule-popover"]'))) scheduling = null
    }
    window.addEventListener('scroll', close, true)
    return () => window.removeEventListener('scroll', close, true)
  })

  const project = $derived(app.viewProject)
  const dateView = $derived(DATE_VIEWS.find((d) => d.kind === app.view?.kind) ?? null)
  const heading = $derived(project?.name ?? dateView?.label ?? (app.view?.kind === 'inbox' ? 'Inbox' : 'All tasks'))
  const meta = $derived.by(() => {
    if (dateView) {
      const { from, to } = dateViewRange(dateView.kind, app.now)
      return from === to ? formatCalendarDate(from) : `${formatCalendarDate(from)} – ${formatCalendarDate(to)}`
    }
    if (!project) return app.view?.kind === 'inbox' ? 'Tasks without a project' : ''
    return [project.client, project.hourlyRateCents != null ? formatRate(project.hourlyRateCents) : ''].filter(Boolean).join(' · ')
  })
  const openTasks = $derived(
    app.viewTasks
      .filter((t) => !t.doneAt)
      .sort(
        (a, b) =>
          (a.dueDate ?? '9999-99-99').localeCompare(b.dueDate ?? '9999-99-99') || b.priority - a.priority || b.createdAt - a.createdAt,
      ),
  )
  const doneTasks = $derived(app.viewTasks.filter((t) => t.doneAt).sort((a, b) => b.doneAt! - a.doneAt!))
  const placeholder = $derived(
    project ? `Add a task to ${project.name}…` : dateView ? `Add a task due ${dateView.kind === 'tomorrow' ? 'tomorrow' : 'today'}…` : 'Add a task…',
  )

  async function add(e: SubmitEvent) {
    e.preventDefault()
    if (!title.trim()) return
    await app.createTask(title)
    title = ''
  }
</script>

<svelte:window
  onclick={() => (scheduling = null)}
  onkeydown={(e) => e.key === 'Escape' && (scheduling = null)}
  onresize={() => (scheduling = null)}
/>

{#if !app.view}
  <div class="h-full flex flex-col items-center justify-center gap-2 opacity-40" data-testid="no-tabs">
    <i class="ph ph-cards text-4xl"></i>
    Open the Inbox or a project from the sidebar
  </div>
{:else}
<div class="p-3 max-w-4xl">
  <div class="flex items-center gap-3">
    {#if project}<span class="size-3 rounded shrink-0" style:background={project.color}></span>{/if}
    <h1 class="text-xl font-semibold truncate" data-testid="view-title">{heading}</h1>
    {#if project}
      <button class="btn btn-ghost btn-xs btn-square opacity-60" title="Edit project" data-testid="edit-project" onclick={() => (app.projectDialog = { project })}>
        <i class="ph ph-pencil-simple text-base"></i>
      </button>
    {/if}
    {#if meta}<span class="text-xs opacity-50 truncate">{meta}</span>{/if}
    <div class="ml-auto text-right text-xs opacity-60 shrink-0">
      This week
      <div class="text-base font-semibold tabular-nums opacity-100" data-testid="view-week-total">{formatHours(app.viewWeekMs())}</div>
    </div>
  </div>

  <form class="mt-3 mb-2 flex items-center gap-2 border border-base-content/10 rounded-lg px-3 focus-within:border-base-content/30" onsubmit={add}>
    <i class="ph ph-plus text-base opacity-50"></i>
    <input class="flex-1 bg-transparent py-2 outline-none" {placeholder} bind:value={title} data-testid="new-task" />
    <kbd class="kbd kbd-sm opacity-50">⏎</kbd>
  </form>

  <div class="flex flex-col" data-testid="open-tasks">
    {#each openTasks as task (task.id)}
      <TaskRow {task} showProject={!project && app.view?.kind !== 'inbox'} onschedule={(anchor) => schedule(task.id, anchor)} onmenu={(x, y) => openMenu(task.id, x, y)} />
    {:else}
      <p class="py-10 text-center opacity-40">No open tasks</p>
    {/each}
  </div>

  {#if doneTasks.length}
    <button class="inline-flex items-center gap-1 self-start text-xs opacity-70 hover:opacity-100 cursor-pointer mt-4" data-testid="toggle-done" onclick={() => (showDone = !showDone)}>
      <i class={['ph text-base', showDone ? 'ph-caret-down' : 'ph-caret-right']}></i>Completed · {doneTasks.length}
    </button>
    {#if showDone}
      <div class="flex flex-col" data-testid="done-tasks">
        {#each doneTasks as task (task.id)}
          <TaskRow {task} showProject={!project && app.view?.kind !== 'inbox'} onschedule={(anchor) => schedule(task.id, anchor)} onmenu={(x, y) => openMenu(task.id, x, y)} />
        {/each}
      </div>
    {/if}
  {/if}
</div>
{/if}

{#if scheduling && scheduledTask}
  <div
    class="fixed z-50 w-80 rounded-lg border border-base-content/10 bg-base-200 shadow-lg p-3 flex flex-col gap-3"
    style:right="{window.innerWidth - scheduling.rect.right}px"
    style:top={popoverBelow ? `${scheduling.rect.bottom + 4}px` : undefined}
    style:bottom={popoverBelow ? undefined : `${window.innerHeight - scheduling.rect.top + 4}px`}
    data-testid="schedule-popover"
    onclick={(e) => e.stopPropagation()}
  >
    <TaskSchedule task={scheduledTask} prefix="schedule" />
  </div>
{/if}

{#if menu && menuTask}
  {#key menu}
    <TaskMenu task={menuTask} x={menu.x} y={menu.y} onclose={() => (menu = null)} />
  {/key}
{/if}
