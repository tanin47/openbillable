<script lang="ts">
  import type { NotificationPermission } from '../../shared/types'
  import { badgesAllowed } from '../../shared/format'

  let { permission, onrequest, onopensettings }: { permission: NotificationPermission | null; onrequest: () => void; onopensettings: () => void } =
    $props()

  const allowed = $derived(!!permission && badgesAllowed(permission))
  const notAsked = $derived(permission?.authorization === 'notDetermined')
  const badgesOnly = $derived(permission?.authorization === 'authorized' || permission?.authorization === 'provisional')
</script>

<div class="flex flex-col gap-1.5 text-[13px]" data-testid="notification-permission" data-state={allowed ? 'allowed' : 'notAllowed'}>
  {#if allowed}
    <p class="flex items-center gap-2"><i class="ph ph-check-circle text-base text-success"></i>Allowed by macOS</p>
  {:else}
    <p class="flex items-center gap-2">
      <i class="ph ph-warning text-base text-warning"></i>Not allowed by macOS
      {#if notAsked}
        <button type="button" class="btn btn-xs btn-outline ml-auto" data-testid="notification-permission-allow" onclick={onrequest}>
          <i class="ph ph-bell-ringing text-sm"></i>Allow notifications
        </button>
      {:else}
        <button type="button" class="btn btn-xs btn-outline ml-auto" data-testid="notification-permission-open-settings" onclick={onopensettings}>
          <i class="ph ph-gear text-sm"></i>Open notification settings
        </button>
      {/if}
    </p>
    <p class="text-xs opacity-60 leading-relaxed">
      macOS only shows the timer on the Dock when OpenTasklog is allowed to send notifications.
      {#if !notAsked}
        In System Settings → Notifications → OpenTasklog, turn on {badgesOnly ? 'Badge application icon' : 'Allow notifications and Badge application icon'}.
      {/if}
    </p>
  {/if}
</div>
