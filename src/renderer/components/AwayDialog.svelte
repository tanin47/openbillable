<script lang="ts">
  import { app } from '../state.svelte'
  import { formatTime } from '../format'

  let dialog: HTMLDialogElement

  const away = $derived(app.away)
  const minutes = $derived(away ? Math.round((away.until - away.since) / 60000) : 0)
  const duration = $derived(minutes >= 60 ? `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`)
  const reason = $derived(
    away?.reason === 'asleep' ? 'Your Mac was asleep' : away?.reason === 'locked' ? 'Your screen was locked' : 'No activity was detected',
  )

  $effect(() => {
    if (away && !dialog.open) dialog.showModal()
    if (!away && dialog.open) dialog.close()
  })
</script>

<dialog class="modal" bind:this={dialog} oncancel={(e) => e.preventDefault()}>
  <div class="modal-box bg-base-200 max-w-md flex flex-col gap-3" data-testid="away-dialog">
    {#if away}
      <h3 class="font-semibold text-base flex items-center gap-2">
        <i class="ph ph-hourglass-medium text-lg opacity-70"></i><span>You were away for <span data-testid="away-duration">{duration}</span></span>
      </h3>
      <p class="opacity-80 leading-relaxed">
        {reason} from {formatTime(away.since)} to {formatTime(away.until)} while the timer was running on
        <span class="font-medium" data-testid="away-task">{away.taskTitle}</span>.
      </p>
      <div class="flex flex-col gap-1.5 mt-1">
        <button class="btn btn-sm justify-start" data-testid="away-discard" onclick={() => app.resolveAway('discard')}>
          <i class="ph ph-scissors text-base"></i>Discard the away time and keep the timer running
        </button>
        <button class="btn btn-sm justify-start" data-testid="away-stop" onclick={() => app.resolveAway('stop')}>
          <i class="ph ph-stop text-base"></i>Stop the timer at {formatTime(away.since)}
        </button>
        <button class="btn btn-sm btn-ghost justify-start" data-testid="away-keep" onclick={() => app.resolveAway('keep')}>
          <i class="ph ph-check text-base"></i>Keep the time, I was working
        </button>
      </div>
    {/if}
  </div>
</dialog>
