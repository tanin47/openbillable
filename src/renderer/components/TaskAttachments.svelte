<script lang="ts">
  import type { Attachment } from '../../shared/types'
  import { api } from '../api'
  import { app } from '../state.svelte'
  import { attachmentIcon, attachmentUrl, formatSize, isImage } from '../attachments'

  let { taskId }: { taskId: string } = $props()

  let attachments = $state<Attachment[]>([])
  let confirmingDelete = $state<string | null>(null)
  let broken = $state<Record<string, true>>({})
  let input = $state<HTMLInputElement>()

  $effect(() => {
    void app.version
    const id = taskId
    api.listAttachments(id).then((list) => {
      if (id === taskId) attachments = list
    })
  })

  async function choose(e: Event & { currentTarget: HTMLInputElement }) {
    const files = [...(e.currentTarget.files ?? [])]
    e.currentTarget.value = ''
    if (files.length) await app.attachFiles(taskId, files)
  }
</script>

<div>
  <div class="text-xs uppercase tracking-wide opacity-50 mb-1">Attachments</div>
  <input type="file" multiple class="hidden" bind:this={input} data-testid="attachment-input" onchange={choose} />
  <div class="flex flex-col" data-testid="attachments">
    {#each attachments as attachment (attachment.id)}
      <div class="group flex items-center gap-2 py-1 text-[13px]" data-testid="attachment" data-name={attachment.name}>
        {#if isImage(attachment) && !broken[attachment.id]}
          <img
            src={attachmentUrl(attachment.id)}
            alt=""
            class="size-8 rounded object-cover shrink-0 bg-base-300"
            data-testid="attachment-thumbnail"
            onerror={() => (broken[attachment.id] = true)}
          />
        {:else}
          <span class="size-8 rounded bg-base-300 shrink-0 flex items-center justify-center">
            <i class={['ph text-base opacity-70', attachment.missing ? 'ph-warning' : attachmentIcon(attachment)]}></i>
          </span>
        {/if}
        <button
          class="min-w-0 flex-1 flex flex-col items-start text-left cursor-pointer disabled:cursor-default"
          title={attachment.missing ? `${attachment.name} is missing from this computer` : `Open ${attachment.name}`}
          disabled={attachment.missing}
          data-testid="attachment-open"
          onclick={() => app.openAttachment(attachment.id)}
        >
          <span class="truncate max-w-full group-hover:underline">{attachment.name}</span>
          <span class="opacity-50" data-testid="attachment-size">{attachment.missing ? 'Missing' : formatSize(attachment.size)}</span>
        </button>
        {#if confirmingDelete === attachment.id}
          <button class="btn btn-ghost btn-xs text-error" data-testid="attachment-delete-confirm" onclick={() => app.deleteAttachment(attachment.id)}>Delete</button>
          <button class="btn btn-ghost btn-xs" onclick={() => (confirmingDelete = null)}>Cancel</button>
        {:else}
          <div class="flex opacity-0 group-hover:opacity-100 focus-within:opacity-100">
            {#if !attachment.missing}
              <button class="btn btn-ghost btn-xs btn-square" title="Save a copy" data-testid="attachment-save" onclick={() => app.saveAttachmentAs(attachment.id)}>
                <i class="ph ph-download-simple text-base"></i>
              </button>
            {/if}
            <button class="btn btn-ghost btn-xs btn-square" title="Delete" data-testid="attachment-delete" onclick={() => (confirmingDelete = attachment.id)}>
              <i class="ph ph-trash text-base"></i>
            </button>
          </div>
        {/if}
      </div>
    {/each}
  </div>
  <button class="inline-flex items-center gap-1 self-start text-xs opacity-70 hover:opacity-100 cursor-pointer mt-1" data-testid="attach-file" onclick={() => input?.click()}>
    <i class="ph ph-paperclip text-base"></i>Attach file
  </button>
</div>
