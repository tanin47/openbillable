<script lang="ts">
  import { untrack } from 'svelte'
  import type { Invoice, MercuryAccount } from '../../shared/types'
  import { api } from '../api'
  import { app, errorMessage } from '../state.svelte'
  import { formatCalendarDate, formatMoney, lineAmountMicros } from '../format'

  let dialog: HTMLDialogElement
  let invoice = $state<Invoice | null>(null)
  let totalMicros = $state(0)
  let accounts = $state<MercuryAccount[] | null>(null)
  let accountId = $state('')
  let sendEmail = $state(true)
  let achDebitEnabled = $state(true)
  let error = $state<string | null>(null)
  let sending = $state(false)

  const previousSend = $derived(invoice?.sends.filter((s) => s.provider === 'mercury').at(-1) ?? null)

  $effect(() => {
    const target = app.sendingInvoice
    if (target?.provider !== 'mercury') return
    untrack(() => {
      invoice = null
      accounts = null
      error = null
      sending = false
      sendEmail = true
      achDebitEnabled = true
      dialog.showModal()
      void load(target.invoiceId)
    })
  })

  async function load(invoiceId: string) {
    try {
      const result = await api.getInvoice(invoiceId)
      invoice = result.invoice
      totalMicros = result.items.reduce((sum, i) => sum + lineAmountMicros(i.quantity, i.unitPriceMicros), 0)
      accounts = await api.listMercuryAccounts()
      const saved = app.integrations?.mercury.accountId
      accountId = accounts.find((a) => a.id === saved)?.id ?? accounts[0]?.id ?? ''
    } catch (e) {
      accounts = []
      error = errorMessage(e)
    }
  }

  async function send(e: SubmitEvent) {
    e.preventDefault()
    if (!invoice || !accountId) return
    sending = true
    const ok = await app.sendInvoiceToMercury(invoice.id, { accountId, sendEmail, achDebitEnabled })
    sending = false
    if (ok) {
      close()
      return
    }
    error = app.error
    app.error = null
  }

  function close() {
    app.sendingInvoice = null
    dialog.close()
  }

  function onClose() {
    if (!dialog.open) app.sendingInvoice = null
  }
</script>

<dialog class="modal" bind:this={dialog} onclose={onClose}>
  <form class="modal-box bg-base-200 max-w-md flex flex-col gap-3" onsubmit={send} data-testid="send-mercury-dialog">
    <h3 class="font-semibold text-base flex items-center gap-2"><i class="ph ph-bank text-lg opacity-70"></i>Send to Mercury</h3>

    {#if invoice}
      <div class="rounded-lg border border-base-content/10 px-3 py-2 flex flex-col gap-0.5 text-sm">
        <div class="flex items-center">
          <span class="font-medium">{invoice.number}</span>
          <span class="ml-auto tabular-nums font-semibold" data-testid="send-total">{formatMoney(totalMicros)}</span>
        </div>
        <div class="text-xs opacity-70" data-testid="send-recipient">
          To {invoice.to.name || 'no name'}{invoice.to.email ? ` <${invoice.to.email}>` : ''}
        </div>
        {#if invoice.dueDate}
          <div class="text-xs opacity-70">Due {formatCalendarDate(invoice.dueDate)}</div>
        {/if}
      </div>
    {/if}

    {#if previousSend}
      <div class="text-xs flex items-start gap-1.5 text-warning" data-testid="send-previous">
        <i class="ph ph-warning text-sm"></i>
        Already sent on {new Date(previousSend.sentAt).toLocaleDateString()}. Sending again creates another invoice on Mercury.
      </div>
    {/if}

    <label class="flex flex-col gap-1 text-xs opacity-80">
      Get paid into
      <select class="select select-sm w-full" bind:value={accountId} disabled={!accounts?.length} data-testid="send-account">
        {#if accounts === null}
          <option value="">Loading accounts…</option>
        {:else if accounts.length === 0}
          <option value="">No accounts</option>
        {/if}
        {#each accounts ?? [] as account (account.id)}
          <option value={account.id}>{account.name}</option>
        {/each}
      </select>
    </label>
    <label class="flex items-center gap-2 text-xs opacity-80">
      <input type="checkbox" class="checkbox checkbox-xs" bind:checked={sendEmail} data-testid="send-email" />
      Email the invoice to {invoice?.to.email || 'the customer'} now
    </label>
    <label class="flex items-center gap-2 text-xs opacity-80">
      <input type="checkbox" class="checkbox checkbox-xs" bind:checked={achDebitEnabled} data-testid="send-ach" />
      Let the customer pay by ACH debit
    </label>

    {#if error}
      <div class="text-xs text-error flex items-start gap-1.5" data-testid="send-error">
        <i class="ph ph-warning-circle text-sm"></i>{error}
      </div>
    {/if}

    <div class="modal-action mt-2">
      <button type="button" class="btn btn-sm btn-ghost" onclick={close}>Cancel</button>
      <button type="submit" class="btn btn-sm btn-neutral" disabled={!invoice || !accountId || sending} data-testid="send-confirm">
        {sending ? 'Sending…' : 'Create invoice on Mercury'}
      </button>
    </div>
  </form>
  <form method="dialog" class="modal-backdrop"><button>close</button></form>
</dialog>
