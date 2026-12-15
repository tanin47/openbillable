<script lang="ts">
  import type { RepeatFreq, RepeatRule, Task } from '../../shared/types'
  import { app, dateViewRange } from '../state.svelte'

  let { task, prefix }: { task: Task; prefix: string } = $props()

  let addingStart = $state(false)

  const presets = $derived([
    { label: 'Today', value: dateViewRange('today', app.now).from },
    { label: 'Tomorrow', value: dateViewRange('tomorrow', app.now).from },
  ])

  const repeatUnits: Record<RepeatFreq, string> = { daily: 'day', weekdays: 'weekday', weekly: 'week', monthly: 'month', yearly: 'year' }

  function setRepeat(change: Partial<RepeatRule>) {
    const current = task.repeat ?? { freq: 'weekly', interval: 1, from: 'due' }
    app.updateTask(task.id, { repeat: { ...current, ...change } })
  }
</script>

{#snippet dateField(label: string, testid: string, value: string | null, min: string | null, max: string | null, clearable: boolean, onset: (v: string | null) => void)}
  <label class="flex items-center gap-2 text-[13px] opacity-80 whitespace-nowrap">
    <i class="ph ph-calendar-blank text-base"></i><span data-testid="{testid}-label">{label}</span>
    <input
      type="date"
      class="input input-sm text-[13px] ml-auto min-w-0 flex-1 max-w-40 relative ps-8! [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:left-2.5"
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
  <div class="flex justify-end gap-3 pr-8 -mt-2 text-[13px]">
    {#each presets as preset (preset.label)}
      <button
        type="button"
        class={['inline-flex items-center cursor-pointer disabled:cursor-default disabled:opacity-30', preset.value === value ? 'opacity-100 font-semibold' : 'opacity-70 hover:opacity-100']}
        disabled={(!!min && preset.value < min) || (!!max && preset.value > max)}
        data-testid="{testid}-{preset.label.toLowerCase()}"
        onclick={() => preset.value !== value && onset(preset.value)}
      >{preset.label}</button>
    {/each}
  </div>
{/snippet}

{#if task.startDate || addingStart}
  {@render dateField('Start', `${prefix}-start-date`, task.startDate, null, task.dueDate, true, (v) => {
    addingStart = false
    if (v !== null || task.startDate) app.updateTask(task.id, { startDate: v })
  })}
{/if}
{@render dateField('Due', `${prefix}-due-date`, task.dueDate, task.startDate, null, !!task.dueDate, (v) => {
  if (v === null) addingStart = false
  app.updateTask(task.id, { dueDate: v })
})}
{#if task.dueDate && !task.startDate && !addingStart}
  <button class="inline-flex items-center gap-1 self-start text-xs opacity-70 hover:opacity-100 cursor-pointer -mt-1" data-testid="{prefix}-add-start-date" onclick={() => (addingStart = true)}>
    <i class="ph ph-plus text-sm"></i>Start date
  </button>
{/if}

{#if task.dueDate}
  <label class="flex items-center gap-2 text-[13px] opacity-80 whitespace-nowrap">
    <i class="ph ph-arrows-clockwise text-base"></i>Repeat
    <select
      class="select select-sm text-[13px] ml-auto min-w-0 flex-1 max-w-40"
      value={task.repeat?.freq ?? ''}
      data-testid="{prefix}-repeat"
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
    <div class="flex flex-wrap items-center gap-2 text-[13px] opacity-80 whitespace-nowrap pl-6">
      {#if task.repeat.freq !== 'weekdays'}
        Every
        <input
          type="number"
          min="1"
          max="999"
          class="input input-sm text-[13px] w-14"
          value={task.repeat.interval}
          data-testid="{prefix}-repeat-interval"
          onchange={(e) => {
            const interval = Number(e.currentTarget.value)
            if (Number.isInteger(interval) && interval >= 1 && interval <= 999) setRepeat({ interval })
            else e.currentTarget.value = String(task.repeat!.interval)
          }}
        />
        {repeatUnits[task.repeat.freq]}{task.repeat.interval === 1 ? '' : 's'}
      {/if}
      <select
        class="select select-sm text-[13px] ml-auto w-auto shrink-0"
        value={task.repeat.from}
        data-testid="{prefix}-repeat-from"
        onchange={(e) => setRepeat({ from: e.currentTarget.value as RepeatRule['from'] })}
      >
        <option value="due">After due date</option>
        <option value="completion">After completion</option>
      </select>
      <span class="w-6 shrink-0"></span>
    </div>
  {/if}
{/if}
