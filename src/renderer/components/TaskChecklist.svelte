<script lang="ts">
  import type { ChecklistItem, ChecklistKind } from '../../shared/types'
  import { app } from '../state.svelte'

  let { taskId, kind, items }: { taskId: string; kind: ChecklistKind; items: ChecklistItem[] } = $props()

  const labels = {
    subtask: { heading: 'Subtasks', add: 'Add subtask', icon: 'ph-list-checks', placeholder: 'Subtask', check: 'Done', uncheck: 'Not done' },
    blocker: { heading: 'Blocked', add: 'Add blocker', icon: 'ph-prohibit', placeholder: 'Why is it blocked?', check: 'Unblocked', uncheck: 'Still blocked' },
  }
  const label = $derived(labels[kind])

  let adding = $state(false)
  let draft = $state('')

  const openCount = $derived(items.filter((i) => !i.doneAt).length)

  async function add(keepAdding: boolean) {
    const text = draft.trim()
    draft = ''
    adding = keepAdding && !!text
    if (text) await app.addChecklistItem(taskId, kind, text)
  }

  function rename(item: ChecklistItem, input: HTMLTextAreaElement) {
    const text = input.value.replace(/\s*\n\s*/g, ' ').trim()
    if (text && text !== item.text) app.updateChecklistItem(item.id, { text })
    else input.value = item.text
  }
</script>

<div data-testid="{kind}s">
  {#if items.length}
    <div class="text-xs uppercase tracking-wide opacity-50 mb-1">
      {label.heading}
      <span class="tabular-nums" data-testid="{kind}s-count">{kind === 'blocker' ? openCount : `${items.length - openCount}/${items.length}`}</span>
    </div>
  {/if}
  <div class="flex flex-col">
    {#each items as item (item.id)}
      <div class="group flex items-start gap-2 text-[13px]" data-testid={kind} data-text={item.text}>
        <div class="h-6 flex items-center shrink-0">
          <input
            type="checkbox"
            class="checkbox checkbox-xs"
            title={item.doneAt ? label.uncheck : label.check}
            checked={!!item.doneAt}
            data-testid="{kind}-done"
            onchange={(e) => app.updateChecklistItem(item.id, { done: e.currentTarget.checked })}
          />
        </div>
        <textarea
          class={['flex-1 min-w-0 bg-transparent outline-none leading-6 resize-none overflow-hidden [field-sizing:content] break-words border-b border-transparent focus:border-base-content/20', item.doneAt && 'line-through opacity-50']}
          rows="1"
          value={item.text}
          data-testid="{kind}-text"
          onblur={(e) => rename(item, e.currentTarget)}
          onkeydown={(e) => {
            if (e.key === 'Escape') e.currentTarget.value = item.text
            if (e.key !== 'Enter' && e.key !== 'Escape') return
            e.preventDefault()
            e.currentTarget.blur()
          }}
        ></textarea>
        <button
          class="btn btn-ghost btn-xs btn-square opacity-0 group-hover:opacity-60 hover:opacity-100 focus:opacity-100"
          title="Delete"
          data-testid="{kind}-delete"
          onclick={() => app.deleteChecklistItem(item.id)}
        >
          <i class="ph ph-x text-base"></i>
        </button>
      </div>
    {/each}
  </div>
  {#if adding}
    <div class="flex items-start gap-2 text-[13px]">
      <div class="h-6 flex items-center shrink-0"><i class="ph ph-plus text-base opacity-50"></i></div>
      <textarea
        class="flex-1 min-w-0 bg-transparent outline-none leading-6 resize-none overflow-hidden [field-sizing:content] break-words border-b border-base-content/20"
        rows="1"
        placeholder={label.placeholder}
        {@attach (el) => el.focus()}
        bind:value={draft}
        data-testid="{kind}-input"
        onblur={() => add(false)}
        onkeydown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            void add(true)
          } else if (e.key === 'Escape') {
            draft = ''
            e.currentTarget.blur()
          }
        }}
      ></textarea>
    </div>
  {:else}
    <button class="inline-flex items-center gap-1 self-start text-xs opacity-70 hover:opacity-100 cursor-pointer mt-1" data-testid="add-{kind}" onclick={() => (adding = true)}>
      <i class="ph {label.icon} text-base"></i>{label.add}
    </button>
  {/if}
</div>
