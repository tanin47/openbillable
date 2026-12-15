<script lang="ts">
  import type { Subtask, Task } from '../../shared/types'
  import { app } from '../state.svelte'

  let { task }: { task: Task } = $props()

  let adding = $state(false)
  let draft = $state('')

  const doneCount = $derived(task.subtasks.filter((s) => s.doneAt).length)

  async function add(keepAdding: boolean) {
    const title = draft.trim()
    draft = ''
    adding = keepAdding && !!title
    if (title) await app.addSubtask(task.id, title)
  }

  function rename(subtask: Subtask, input: HTMLInputElement) {
    const title = input.value.trim()
    if (title && title !== subtask.title) app.updateSubtask(subtask.id, { title })
    else input.value = subtask.title
  }
</script>

<div>
  {#if task.subtasks.length}
    <div class="text-xs uppercase tracking-wide opacity-50 mb-1">
      Subtasks <span class="tabular-nums" data-testid="subtasks-count">{doneCount}/{task.subtasks.length}</span>
    </div>
  {/if}
  <div class="flex flex-col" data-testid="subtasks">
    {#each task.subtasks as subtask (subtask.id)}
      <div class="group flex items-center gap-2 text-xs" data-testid="subtask" data-title={subtask.title}>
        <input
          type="checkbox"
          class="checkbox checkbox-xs"
          checked={!!subtask.doneAt}
          data-testid="subtask-done"
          onchange={(e) => app.updateSubtask(subtask.id, { done: e.currentTarget.checked })}
        />
        <input
          class={['flex-1 min-w-0 bg-transparent outline-none leading-6 border-b border-transparent focus:border-base-content/20', subtask.doneAt && 'line-through opacity-50']}
          value={subtask.title}
          data-testid="subtask-title"
          onblur={(e) => rename(subtask, e.currentTarget)}
          onkeydown={(e) => {
            if (e.key === 'Escape') e.currentTarget.value = subtask.title
            if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
          }}
        />
        <button
          class="btn btn-ghost btn-xs btn-square opacity-0 group-hover:opacity-60 hover:opacity-100 focus:opacity-100"
          title="Delete subtask"
          data-testid="subtask-delete"
          onclick={() => app.deleteSubtask(subtask.id)}
        >
          <i class="ph ph-x text-base"></i>
        </button>
      </div>
    {/each}
  </div>
  {#if adding}
    <div class="flex items-center gap-2 text-xs">
      <i class="ph ph-plus text-base opacity-50"></i>
      <input
        class="flex-1 min-w-0 bg-transparent outline-none leading-6 border-b border-base-content/20"
        placeholder="Subtask"
        {@attach (el) => el.focus()}
        bind:value={draft}
        data-testid="subtask-input"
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
      />
    </div>
  {:else}
    <button class="inline-flex items-center gap-1 self-start text-xs opacity-70 hover:opacity-100 cursor-pointer mt-1" data-testid="add-subtask" onclick={() => (adding = true)}>
      <i class="ph ph-list-checks text-base"></i>Add subtask
    </button>
  {/if}
</div>
