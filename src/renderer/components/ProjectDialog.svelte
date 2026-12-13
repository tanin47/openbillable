<script lang="ts">
  import { untrack } from 'svelte'
  import { app, PROJECT_COLORS } from '../state.svelte'

  let dialog: HTMLDialogElement
  let name = $state('')
  let client = $state('')
  let rate = $state('')
  let color = $state(PROJECT_COLORS[0])
  let confirmingDelete = $state(false)

  const rateCents = $derived(rate.trim() === '' ? null : Math.round(Number(rate) * 100))
  const valid = $derived(name.trim() !== '' && (rateCents === null || (Number.isFinite(rateCents) && rateCents >= 0)))

  const editing = $derived(app.projectDialog?.project ?? null)

  $effect(() => {
    if (!app.projectDialog) return
    const project = app.projectDialog.project
    untrack(() => {
      name = project?.name ?? ''
      client = project?.client ?? ''
      rate = project?.hourlyRateCents != null ? String(project.hourlyRateCents / 100) : ''
      color = project?.color ?? PROJECT_COLORS[app.projects.length % PROJECT_COLORS.length]
      confirmingDelete = false
      dialog.showModal()
    })
  })

  async function save(e: SubmitEvent) {
    e.preventDefault()
    if (!valid) return
    const input = { name, client, color, hourlyRateCents: rateCents }
    if (editing) await app.updateProject(editing.id, input)
    else await app.createProject(input)
    close()
  }

  async function remove() {
    if (!editing) return
    await app.deleteProject(editing.id)
    close()
  }

  function close() {
    app.projectDialog = null
    dialog.close()
  }

  function onClose() {
    if (!dialog.open) app.projectDialog = null
  }
</script>

<dialog class="modal" bind:this={dialog} onclose={onClose}>
  <form class="modal-box bg-base-200 max-w-sm flex flex-col gap-3" onsubmit={save} data-testid="project-dialog">
    <h3 class="font-semibold text-base">{editing ? 'Edit project' : 'New project'}</h3>
    <label class="flex flex-col gap-1 text-xs opacity-80">
      Name
      <input class="input input-sm w-full" bind:value={name} data-testid="project-name" />
    </label>
    <label class="flex flex-col gap-1 text-xs opacity-80">
      Client
      <input class="input input-sm w-full" bind:value={client} placeholder="Optional" data-testid="project-client" />
    </label>
    <label class="flex flex-col gap-1 text-xs opacity-80">
      Hourly rate (USD)
      <input class="input input-sm w-full" bind:value={rate} placeholder="Optional" inputmode="decimal" data-testid="project-rate" />
    </label>
    <div class="flex flex-col gap-1 text-xs opacity-80">
      Color
      <div class="flex flex-wrap gap-2" data-testid="project-colors">
        {#each PROJECT_COLORS as c (c)}
          <button
            type="button"
            class={['size-5 rounded', c === color && 'ring-2 ring-base-content ring-offset-2 ring-offset-base-200']}
            style:background={c}
            title={c}
            onclick={() => (color = c)}
          ></button>
        {/each}
      </div>
    </div>
    <div class="modal-action mt-2 items-center">
      {#if editing}
        {#if confirmingDelete}
          <span class="text-xs opacity-70 mr-auto">Tasks move to the Inbox.</span>
          <button type="button" class="btn btn-sm btn-ghost text-error" data-testid="project-delete-confirm" onclick={remove}>Delete</button>
        {:else}
          <button type="button" class="btn btn-sm btn-ghost mr-auto text-error" data-testid="project-delete" onclick={() => (confirmingDelete = true)}>
            <i class="ph ph-trash text-base"></i>Delete
          </button>
        {/if}
      {/if}
      <button type="button" class="btn btn-sm btn-ghost" onclick={close}>Cancel</button>
      <button type="submit" class="btn btn-sm btn-neutral" disabled={!valid} data-testid="project-save">Save</button>
    </div>
  </form>
  <form method="dialog" class="modal-backdrop"><button>close</button></form>
</dialog>
