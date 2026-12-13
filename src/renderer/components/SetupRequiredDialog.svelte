<script lang="ts">
  import { app } from '../state.svelte'

  let dialog: HTMLDialogElement

  $effect(() => {
    if (app.setupRequired) dialog.showModal()
  })

  function openSettings() {
    close()
    app.settingsTab = 'invoicing'
    app.settingsOpen = true
  }

  function close() {
    app.setupRequired = null
    dialog.close()
  }

  function onClose() {
    if (!dialog.open) app.setupRequired = null
  }
</script>

<dialog class="modal" bind:this={dialog} onclose={onClose}>
  <div class="modal-box bg-base-200 max-w-sm flex flex-col gap-3" data-testid="setup-required-dialog">
    <h3 class="font-semibold text-base flex items-center gap-2"><i class="ph ph-plugs text-lg opacity-70"></i>Set up Mercury</h3>
    <p class="text-sm opacity-80">To send invoices to Mercury, add your Mercury API key in Settings.</p>
    <div class="modal-action mt-2">
      <button class="btn btn-sm btn-ghost" onclick={close}>Cancel</button>
      <button class="btn btn-sm btn-neutral" data-testid="setup-open-settings" onclick={openSettings}>Open settings</button>
    </div>
  </div>
  <form method="dialog" class="modal-backdrop"><button>close</button></form>
</dialog>
