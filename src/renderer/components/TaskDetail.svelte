<script lang="ts">
  import { untrack } from 'svelte'
  import type { RepeatFreq, RepeatRule, Task, TimeEntry } from '../../shared/types'
  import { api } from '../api'
  import { app } from '../state.svelte'
  import { formatClock } from '../format'
  import EntryRow from './EntryRow.svelte'
  import EntryForm from './EntryForm.svelte'

  let { task, width }: { task: Task; width: number } = $props()

  let title = $state(untrack(() => task.title))
  let notes = $state(untrack(() => task.notes))
  let entries = $state<TimeEntry[]>([])
  let adding = $state(false)
  let confirmingDelete = $state(false)
  let addingStart = $state(false)

  const running = $derived(app.running?.taskId === task.id)

  const repeatUnits: Record<RepeatFreq, string> = { daily: 'day', weekdays: 'weekday', weekly: 'week', monthly: 'month', yearly: 'year' }

  function setRepeat(change: Partial<RepeatRule>) {
    const current = task.repeat ?? { freq: 'weekly', interval: 1, from: 'due' }
    app.updateTask(task.id, { repeat: { ...current, ...change } })
  }

  $effect(() => {
    void app.version
    const id = task.id
    api.listEntries(id).then((list) => {
      if (id === task.id) entries = list
    })
  })

  function saveTitle() {
    title = title.replace(/\s*\n\s*/g, ' ')
    if (title.trim() && title !== task.title) app.updateTask(task.id, { title })
    else title = task.title
  }

  function saveNotes() {
    if (notes !== task.notes) app.updateTask(task.id, { notes })
  }

  async function add(startedAt: number, endedAt: number | null) {
    await app.addEntry(task.id, startedAt, endedAt!)
    if (!app.error) adding = false
  }
</script>

<aside style:width="{width}px" class="shrink-0 border-l border-base-content/10 bg-base-200 overflow-y-auto p-4 flex flex-col gap-3" data-testid="task-detail">
  <div class="flex items-center gap-2 text-xs opacity-60">
    <input
      type="checkbox"
      class="checkbox checkbox-xs"
      checked={!!task.doneAt}
      onchange={(e) => app.updateTask(task.id, { done: e.currentTarget.checked })}
    />
    {task.doneAt ? 'Completed' : 'Open task'}
    <button class="btn btn-ghost btn-xs btn-square ml-auto" title="Close" data-testid="detail-close" onclick={() => app.select(null)}>
      <i class="ph ph-x text-base"></i>
    </button>
  </div>

  <textarea
    class="bg-transparent text-base font-semibold outline-none border-b border-transparent focus:border-base-content/20 pb-1 shrink-0 resize-none overflow-hidden [field-sizing:content] break-words"
    rows="1"
    bind:value={title}
    data-testid="detail-title"
    onblur={saveTitle}
    onkeydown={(e) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      e.currentTarget.blur()
    }}
  ></textarea>

  <label class="flex items-center gap-2 text-xs opacity-80 whitespace-nowrap">
    <i class="ph ph-folder text-base"></i>Project
    <select
      class="select select-sm ml-auto min-w-0 flex-1 max-w-48"
      value={task.projectId ?? ''}
      data-testid="detail-project"
      onchange={(e) => app.updateTask(task.id, { projectId: e.currentTarget.value || null })}
    >
      <option value="">No project</option>
      {#each app.projects as project (project.id)}
        <option value={project.id}>{project.name}</option>
      {/each}
    </select>
  </label>

  <div class="flex items-start gap-2 text-xs opacity-80 whitespace-nowrap">
    <span class="flex items-center gap-2 h-6"><i class="ph ph-receipt text-base"></i>{task.invoices.length > 1 ? 'Invoices' : 'Invoice'}</span>
    <div class="ml-auto flex flex-wrap justify-end gap-0.5">
      {#each task.invoices as invoice (invoice.id)}
        <button class="btn btn-ghost btn-xs" data-testid="detail-invoice" onclick={() => app.show({ kind: 'invoice', invoiceId: invoice.id })}>
          {invoice.number}<i class="ph ph-arrow-square-out text-sm"></i>
        </button>
      {:else}
        <span class="opacity-50 pr-2 leading-6" data-testid="detail-invoice-none">Not invoiced</span>
      {/each}
    </div>
  </div>

  {#snippet dateField(label: string, testid: string, value: string | null, min: string | null, max: string | null, clearable: boolean, onset: (v: string | null) => void)}
    <label class="flex items-center gap-2 text-xs opacity-80 whitespace-nowrap">
      <i class="ph ph-calendar-blank text-base"></i><span data-testid="{testid}-label">{label}</span>
      <input
        type="date"
        class="input input-sm ml-auto min-w-0 flex-1 max-w-40"
        value={value ?? ''}
        min={min ?? undefined}
        max={max ?? undefined}
        data-testid={testid}
        onchange={(e) => e.currentTarget.value && onset(e.currentTarget.value)}
      />
      <button
        type="button"
        class={['btn btn-ghost btn-xs btn-square', !clearable && 'invisible']}
        title="Clear {label.toLowerCase()}"
        data-testid="{testid}-clear"
        onclick={() => onset(null)}
      >
        <i class="ph ph-x text-sm"></i>
      </button>
    </label>
  {/snippet}

  {#if task.startDate || addingStart}
    {@render dateField('Start', 'detail-start-date', task.startDate, null, task.dueDate, true, (v) => {
      addingStart = false
      if (v !== null || task.startDate) app.updateTask(task.id, { startDate: v })
    })}
  {/if}
  {@render dateField('Due', 'detail-due-date', task.dueDate, task.startDate, null, !!task.dueDate, (v) => {
    if (v === null) addingStart = false
    app.updateTask(task.id, { dueDate: v })
  })}
  {#if task.dueDate && !task.startDate && !addingStart}
    <button class="btn btn-ghost btn-xs self-start opacity-70 -mt-1 ml-5" data-testid="add-start-date" onclick={() => (addingStart = true)}>
      <i class="ph ph-plus text-sm"></i>Start date
    </button>
  {/if}

  {#if task.dueDate}
    <label class="flex items-center gap-2 text-xs opacity-80 whitespace-nowrap">
      <i class="ph ph-arrows-clockwise text-base"></i>Repeat
      <select
        class="select select-sm ml-auto min-w-0 flex-1 max-w-40"
        value={task.repeat?.freq ?? ''}
        data-testid="detail-repeat"
        onchange={(e) => {
          const freq = e.currentTarget.value as RepeatFreq | ''
          if (freq) setRepeat({ freq })
          else app.updateTask(task.id, { repeat: null })
        }}
      >
        <option value="">Never</option>
        <option value="daily">Daily</option>
        <option value="weekdays">Weekdays</option>
        <option value="weekly">Weekly</option>
        <option value="monthly">Monthly</option>
        <option value="yearly">Yearly</option>
      </select>
      <span class="w-6 shrink-0"></span>
    </label>
    {#if task.repeat}
      <div class="flex flex-wrap items-center gap-2 text-xs opacity-80 whitespace-nowrap pl-6">
        {#if task.repeat.freq !== 'weekdays'}
          Every
          <input
            type="number"
            min="1"
            max="999"
            class="input input-sm w-14"
            value={task.repeat.interval}
            data-testid="detail-repeat-interval"
            onchange={(e) => {
              const interval = Number(e.currentTarget.value)
              if (Number.isInteger(interval) && interval >= 1 && interval <= 999) setRepeat({ interval })
              else e.currentTarget.value = String(task.repeat!.interval)
            }}
          />
          {repeatUnits[task.repeat.freq]}{task.repeat.interval === 1 ? '' : 's'}
        {/if}
        <select
          class="select select-sm ml-auto w-auto shrink-0"
          value={task.repeat.from}
          data-testid="detail-repeat-from"
          onchange={(e) => setRepeat({ from: e.currentTarget.value as RepeatRule['from'] })}
        >
          <option value="due">After due date</option>
          <option value="completion">After completion</option>
        </select>
        <span class="w-6 shrink-0"></span>
      </div>
    {/if}
  {/if}

  <textarea
    class="textarea textarea-sm w-full min-h-20"
    placeholder="Notes"
    bind:value={notes}
    data-testid="detail-notes"
    onblur={saveNotes}
  ></textarea>

  <div class="flex items-center gap-3 border border-base-content/10 rounded-lg px-3 py-2">
    <div>
      <div class="text-xs opacity-60">Total tracked</div>
      <div class={['text-xl font-semibold tabular-nums', running && 'text-success']} data-testid="detail-total">{formatClock(app.taskMs(task))}</div>
    </div>
    {#if running}
      <button class="btn btn-sm ml-auto text-error" data-testid="detail-stop" onclick={() => app.stopTimer()}>
        <i class="ph ph-stop text-base"></i>Stop
      </button>
    {:else}
      <button class="btn btn-sm ml-auto" data-testid="detail-start" onclick={() => app.startTimer(task.id)}>
        <i class="ph ph-play text-base"></i>Start
      </button>
    {/if}
  </div>

  <div>
    <div class="text-xs uppercase tracking-wide opacity-50 mb-1">Time entries</div>
    <div class="flex flex-col" data-testid="entries">
      {#each entries as entry (entry.id)}
        <EntryRow {entry} />
      {:else}
        {#if !adding}<p class="text-xs opacity-40 py-2">No time tracked yet</p>{/if}
      {/each}
    </div>
    {#if adding}
      <EntryForm startedAt={Date.now() - 3600000} endedAt={Date.now()} onsave={add} oncancel={() => (adding = false)} />
    {:else}
      <button class="btn btn-ghost btn-xs mt-1 opacity-70" data-testid="add-entry" onclick={() => (adding = true)}>
        <i class="ph ph-plus text-base"></i>Add time manually
      </button>
    {/if}
  </div>

  <div class="mt-auto pt-4 flex items-center gap-2">
    {#if confirmingDelete}
      <span class="text-xs opacity-70">Delete this task and its time?</span>
      <button class="btn btn-ghost btn-xs text-error ml-auto" data-testid="task-delete-confirm" onclick={() => app.deleteTask(task.id)}>Delete</button>
      <button class="btn btn-ghost btn-xs" onclick={() => (confirmingDelete = false)}>Cancel</button>
    {:else}
      <button class="btn btn-ghost btn-xs text-error opacity-70" data-testid="task-delete" onclick={() => (confirmingDelete = true)}>
        <i class="ph ph-trash text-base"></i>Delete task
      </button>
    {/if}
  </div>
</aside>
