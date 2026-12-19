<script lang="ts">
  import { app } from '../state.svelte'

  let dialog: HTMLDialogElement

  const permission = $derived(app.explainNotifications)

  $effect(() => {
    if (permission && !dialog.open) dialog.showModal()
    if (!permission && dialog.open) dialog.close()
  })

  function onClose() {
    if (app.explainNotifications) void app.dismissNotifications()
  }

  function openSettings() {
    void app.openNotificationSettings()
    void app.dismissNotifications()
  }
</script>

<dialog class="modal" bind:this={dialog} onclose={onClose}>
  <div class="modal-box bg-base-200 max-w-sm flex flex-col gap-3 text-[13px]" data-testid="notifications-dialog">
    {#if permission}
      <h3 class="font-semibold text-base flex items-center gap-2"><i class="ph ph-bell text-lg opacity-70"></i>Show the timer on the Dock</h3>
      <p class="opacity-80 leading-relaxed">
        OpenTasklog shows the running time on its Dock icon and reminds you when a timer has been running for hours. macOS only allows
        both when OpenTasklog can send notifications.
      </p>
      <p class="opacity-80 leading-relaxed" data-testid="notifications-instructions">
        In System Settings → Notifications → OpenTasklog, turn on
        {permission.authorization === 'authorized' || permission.authorization === 'provisional'
          ? 'Badge application icon'
          : 'Allow notifications and Badge application icon'}.
      </p>
      <p class="text-xs opacity-60">You can change this later in Settings → General.</p>
      <div class="modal-action mt-2">
        <button class="btn btn-sm btn-ghost" data-testid="notifications-skip" onclick={() => app.dismissNotifications()}>Skip</button>
        <button class="btn btn-sm btn-neutral" data-testid="notifications-open-settings" onclick={openSettings}>Open notification settings</button>
      </div>
    {/if}
  </div>
  <form method="dialog" class="modal-backdrop"><button>close</button></form>
</dialog>
