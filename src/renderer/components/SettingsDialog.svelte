<script lang="ts">
  import { untrack } from 'svelte'
  import type { BackupFile, BackupStatus } from '../../shared/types'
  import { api } from '../api'
  import { formatDay, formatTime } from '../format'
  import { COMING_SOON_PROVIDERS } from '../providers'
  import { app, errorMessage } from '../state.svelte'

  let dialog: HTMLDialogElement
  let apiKey = $state('')
  let sandbox = $state(false)
  let confirmingRemove = $state(false)
  let testing = $state(false)
  let testResult = $state<{ ok: boolean; message: string } | null>(null)
  let backup = $state<BackupStatus | null>(null)
  let backupBusy = $state(false)
  let backupError = $state<string | null>(null)
  let restoring = $state<BackupFile | null>(null)

  const mercury = $derived(app.integrations?.mercury)

  $effect(() => {
    if (!app.settingsOpen) return
    untrack(() => {
      apiKey = ''
      sandbox = mercury?.sandbox ?? false
      confirmingRemove = false
      testResult = null
      backupError = null
      restoring = null
      void api.getBackupStatus().then((status) => (backup = status))
      dialog.showModal()
    })
  })

  async function save(e: SubmitEvent) {
    e.preventDefault()
    await app.saveMercurySettings({ sandbox, ...(apiKey.trim() && { apiKey }) })
    close()
  }

  async function testKey() {
    testing = true
    testResult = null
    try {
      const accounts = await api.testMercurySettings({ sandbox, ...(apiKey.trim() && { apiKey }) })
      testResult = {
        ok: true,
        message:
          accounts.length === 0
            ? 'The key works, but there are no checking or savings accounts to get paid into.'
            : `The key works. Found ${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'} to get paid into.`,
      }
    } catch (e) {
      testResult = { ok: false, message: errorMessage(e) }
    } finally {
      testing = false
    }
  }

  async function removeKey() {
    await app.saveMercurySettings({ apiKey: '', sandbox: false })
    apiKey = ''
    sandbox = false
    confirmingRemove = false
  }

  async function updateBackup(fn: () => Promise<BackupStatus | null>) {
    backupBusy = true
    backupError = null
    try {
      backup = (await fn()) ?? backup
    } catch (e) {
      backupError = errorMessage(e)
      backup = await api.getBackupStatus()
    } finally {
      backupBusy = false
    }
  }

  async function chooseRestore() {
    backupError = null
    try {
      restoring = await api.chooseBackupFile()
    } catch (e) {
      backupError = errorMessage(e)
    }
  }

  async function restore() {
    backupBusy = true
    try {
      await api.restoreBackup()
      location.reload()
    } catch (e) {
      backupError = errorMessage(e)
      restoring = null
      backupBusy = false
    }
  }

  const describeBackup = (ms: number) => `${formatDay(ms)} at ${formatTime(ms)}`

  function close() {
    app.settingsOpen = false
    dialog.close()
  }

  function onClose() {
    if (!dialog.open) app.settingsOpen = false
  }
</script>

<dialog class="modal" bind:this={dialog} onclose={onClose}>
  <form class="modal-box bg-base-200 max-w-md flex flex-col gap-4" onsubmit={save} data-testid="settings-dialog">
    <h3 class="font-semibold text-base">Settings</h3>

    <section class="flex flex-col gap-2">
      <div class="flex items-center gap-2">
        <i class="ph ph-cloud-arrow-up text-base opacity-70"></i>
        <span class="font-medium">Backup</span>
      </div>
      <p class="text-xs opacity-60">
        Choose a folder that Google Drive, Dropbox, OneDrive, iCloud Drive or another service syncs, so your backups are stored in the
        cloud too. OpenBillable saves a copy of your data there every 30 minutes while you make changes, and when you quit. It keeps
        the latest 100 copies and deletes older ones.
      </p>
      {#if backup?.folder}
        <div class="flex items-center gap-2 text-xs">
          <i class="ph ph-folder text-sm opacity-70"></i>
          <span class="truncate flex-1 [direction:rtl] text-left" title={backup.folder}><bdi data-testid="backup-folder">{backup.folder}</bdi></span>
          <button type="button" class="btn btn-ghost btn-xs" disabled={backupBusy} data-testid="backup-choose" onclick={() => updateBackup(api.chooseBackupFolder)}>
            Change
          </button>
          <button type="button" class="btn btn-ghost btn-xs opacity-70" disabled={backupBusy} data-testid="backup-off" onclick={() => updateBackup(api.turnOffBackups)}>
            Turn off
          </button>
        </div>
        <div class="text-xs opacity-70" data-testid="backup-last">
          {backup.lastBackupAt ? `Last backup ${describeBackup(backup.lastBackupAt)}` : 'No backups yet'} · {backup.count === 1 ? '1 copy' : `${backup.count} copies`}
        </div>
      {/if}
      {#if backupError ?? backup?.error}
        <div class="text-xs text-error flex items-start gap-1.5" data-testid="backup-error">
          <i class="ph ph-warning-circle text-sm"></i>{backupError ?? backup?.error}
        </div>
      {/if}
      {#if restoring}
        <div class="flex flex-col gap-2 rounded-box bg-base-300 p-3 text-xs" data-testid="backup-restore-confirm">
          <span>
            Replace all your data with the backup from {describeBackup(restoring.createdAt)}? A copy of your current data is saved first.
          </span>
          <span class="opacity-60 truncate" title={restoring.name}>{restoring.name}</span>
          <div class="flex justify-end gap-2">
            <button type="button" class="btn btn-ghost btn-xs" disabled={backupBusy} onclick={() => (restoring = null)}>Cancel</button>
            <button type="button" class="btn btn-neutral btn-xs" disabled={backupBusy} data-testid="backup-restore-confirm-button" onclick={restore}>
              Restore
            </button>
          </div>
        </div>
      {:else}
        <div class="flex items-center gap-2">
          {#if backup?.folder}
            <button type="button" class="btn btn-ghost btn-xs" disabled={backupBusy} data-testid="backup-now" onclick={() => updateBackup(api.backUpNow)}>
              <i class="ph ph-floppy-disk text-sm"></i>Back up now
            </button>
          {:else}
            <button type="button" class="btn btn-ghost btn-xs" disabled={backupBusy} data-testid="backup-choose" onclick={() => updateBackup(api.chooseBackupFolder)}>
              <i class="ph ph-folder-open text-sm"></i>Choose folder…
            </button>
          {/if}
          <button type="button" class="btn btn-ghost btn-xs" disabled={backupBusy} data-testid="backup-restore" onclick={chooseRestore}>
            <i class="ph ph-clock-counter-clockwise text-sm"></i>Restore…
          </button>
        </div>
      {/if}
    </section>

    <section class="flex flex-col gap-2">
      <div class="flex items-center gap-2">
        <i class="ph ph-bank text-base opacity-70"></i>
        <span class="font-medium">Mercury</span>
        {#if mercury?.configured}
          <span class="badge badge-sm badge-ghost ml-auto" data-testid="mercury-connected">Key ending in {mercury.keyHint}</span>
        {/if}
      </div>
      <p class="text-xs opacity-60">
        Send invoices to Mercury with an API token. Create a read-write token in Mercury under Settings → API Tokens, and allowlist
        this computer's IP address for it.
      </p>
      <label class="flex flex-col gap-1 text-xs opacity-80">
        API key
        <input
          type="password"
          class="input input-sm w-full"
          bind:value={apiKey}
          oninput={() => (testResult = null)}
          placeholder={mercury?.configured ? 'Enter a new key to replace the saved one' : 'secret-token:mercury_production_…'}
          autocomplete="off"
          data-testid="mercury-api-key"
        />
      </label>
      <div class="flex items-center gap-2">
        <label class="flex items-center gap-2 text-xs opacity-80">
          <input type="checkbox" class="checkbox checkbox-xs" bind:checked={sandbox} onchange={() => (testResult = null)} data-testid="mercury-sandbox" />
          Sandbox key
        </label>
        <button
          type="button"
          class="btn btn-ghost btn-xs ml-auto"
          disabled={testing || (!apiKey.trim() && !mercury?.configured)}
          data-testid="mercury-test"
          onclick={testKey}
        >
          <i class="ph ph-plugs-connected text-sm"></i>{testing ? 'Testing…' : 'Test key'}
        </button>
      </div>
      {#if testResult}
        <div class={['text-xs flex items-start gap-1.5', testResult.ok ? 'text-success' : 'text-error']} data-testid="mercury-test-result">
          <i class={['ph text-sm', testResult.ok ? 'ph-check-circle' : 'ph-warning-circle']}></i>{testResult.message}
        </div>
      {/if}
      {#if mercury?.configured}
        <div class="flex items-center gap-2">
          {#if confirmingRemove}
            <span class="text-xs opacity-70">Remove the saved key?</span>
            <button type="button" class="btn btn-ghost btn-xs text-error" data-testid="mercury-remove-confirm" onclick={removeKey}>Remove</button>
            <button type="button" class="btn btn-ghost btn-xs" onclick={() => (confirmingRemove = false)}>Cancel</button>
          {:else}
            <button type="button" class="btn btn-ghost btn-xs text-error opacity-70" data-testid="mercury-remove" onclick={() => (confirmingRemove = true)}>
              <i class="ph ph-trash text-sm"></i>Remove key
            </button>
          {/if}
        </div>
      {/if}
    </section>

    <section class="flex flex-col gap-2 opacity-50" data-testid="coming-soon">
      {#each COMING_SOON_PROVIDERS as provider (provider.id)}
        <div class="flex items-center gap-2">
          <i class="ph ph-receipt text-base"></i>
          <span class="font-medium">{provider.name}</span>
          <span class="text-xs ml-auto">Coming soon</span>
        </div>
      {/each}
    </section>

    <div class="modal-action mt-0">
      <button type="button" class="btn btn-sm btn-ghost" onclick={close}>Cancel</button>
      <button type="submit" class="btn btn-sm btn-neutral" data-testid="settings-save">Save</button>
    </div>
  </form>
  <form method="dialog" class="modal-backdrop"><button>close</button></form>
</dialog>
