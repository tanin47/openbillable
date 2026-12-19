<script lang="ts">
  import type { DockTimerStatus } from '../../shared/types'
  import { api } from '../api'
  import { app, errorMessage } from '../state.svelte'
  import NotificationPermissionStatus from './NotificationPermissionStatus.svelte'

  let status = $state<DockTimerStatus | null>(null)

  async function update(fn: () => Promise<DockTimerStatus>) {
    try {
      status = await fn()
    } catch (e) {
      app.error = errorMessage(e)
    }
  }

  const refresh = () => update(() => api.getDockTimer())

  void refresh()

  async function openSettings() {
    try {
      await api.openNotificationSettings()
    } catch (e) {
      app.error = errorMessage(e)
    }
  }
</script>

<svelte:window onfocus={refresh} />

<section class="flex flex-col gap-3" data-testid="general-box">
  {#if status}
    <label class="flex items-start gap-3 cursor-pointer">
      <input
        type="checkbox"
        class="toggle toggle-sm mt-0.5"
        checked={status.enabled}
        data-testid="dock-timer-toggle"
        onchange={(e) => update(() => api.setDockTimer(e.currentTarget.checked))}
      />
      <span class="flex flex-col gap-0.5">
        <span class="text-[13px]">Show the timer on the Dock</span>
        <span class="text-xs opacity-60">Show the running time on the OpenTasklog icon in the Dock.</span>
      </span>
    </label>
    {#if status.enabled}
      <NotificationPermissionStatus
        permission={status.permission}
        onrequest={() => update(() => api.requestNotifications())}
        onopensettings={openSettings}
      />
    {/if}
  {/if}
</section>
