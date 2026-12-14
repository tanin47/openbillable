<script lang="ts">
  import type { AttachmentWithTask } from '../../shared/types'
  import { api } from '../api'
  import { app } from '../state.svelte'
  import { formatDay } from '../format'
  import { attachmentIcon, attachmentUrl, formatSize, isImage } from '../attachments'

  let files = $state<AttachmentWithTask[]>([])
  let broken = $state<Record<string, true>>({})

  $effect(() => {
    void app.version
    api.listAllAttachments().then((list) => (files = list))
  })

  const totalSize = $derived(files.reduce((sum, f) => sum + f.size, 0))
</script>

<div class="px-6 py-5 max-w-4xl">
  <div class="flex items-center gap-3">
    <h1 class="text-xl font-semibold" data-testid="view-title">Files</h1>
    {#if files.length}
      <span class="text-xs opacity-50" data-testid="files-summary">{files.length} · {formatSize(totalSize)}</span>
    {/if}
  </div>

  {#if files.length}
    <table class="table table-sm mt-4 table-fixed" data-testid="file-list">
      <thead>
        <tr class="text-xs opacity-60">
          <th>Name</th>
          <th class="w-1/3">Task</th>
          <th class="w-20 text-right">Size</th>
          <th class="w-24">Added</th>
          <th class="w-10"></th>
        </tr>
      </thead>
      <tbody>
        {#each files as file (file.id)}
          {@const project = app.project(file.projectId)}
          <tr class="group hover:bg-base-200" data-testid="file-row" data-name={file.name}>
            <td>
              <button
                class="flex items-center gap-2 min-w-0 max-w-full text-left cursor-pointer disabled:cursor-default"
                title={file.missing ? `${file.name} is missing from this computer` : `Open ${file.name}`}
                disabled={file.missing}
                data-testid="file-open"
                onclick={() => app.openAttachment(file.id)}
              >
                {#if isImage(file) && !broken[file.id]}
                  <img
                    src={attachmentUrl(file.id)}
                    alt=""
                    class="size-5 rounded-sm object-cover shrink-0 bg-base-300"
                    onerror={() => (broken[file.id] = true)}
                  />
                {:else}
                  <i class={['ph text-base opacity-70 shrink-0', file.missing ? 'ph-warning' : attachmentIcon(file)]}></i>
                {/if}
                <span class="truncate">{file.name}</span>
              </button>
            </td>
            <td>
              <button
                class="flex items-center gap-2 min-w-0 max-w-full text-left cursor-pointer opacity-70 hover:opacity-100"
                data-testid="file-task"
                onclick={() => app.select(app.tasks.find((t) => t.id === file.taskId) ?? null)}
              >
                {#if project}<span class="size-2.5 rounded-sm shrink-0" style:background={project.color} title={project.name}></span>{/if}
                <span class="truncate">{file.taskTitle}</span>
              </button>
            </td>
            <td class="text-right tabular-nums opacity-70 whitespace-nowrap">{file.missing ? 'Missing' : formatSize(file.size)}</td>
            <td class="opacity-70 whitespace-nowrap">{formatDay(file.createdAt, app.now)}</td>
            <td class="p-0">
              {#if !file.missing}
                <button class="btn btn-ghost btn-xs btn-square opacity-0 group-hover:opacity-100 focus:opacity-100" title="Save a copy" data-testid="file-save" onclick={() => app.saveAttachmentAs(file.id)}>
                  <i class="ph ph-download-simple text-base"></i>
                </button>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <div class="py-16 flex flex-col items-center gap-2 opacity-40" data-testid="no-files">
      <i class="ph ph-paperclip text-4xl"></i>
      No files yet
      <span class="text-xs">Attach files to a task from its detail panel</span>
    </div>
  {/if}
</div>
