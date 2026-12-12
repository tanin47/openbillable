<script lang="ts">
  import type { Invoice, InvoiceItem, InvoiceParty, InvoiceSide, PastInvoiceParty } from '../../shared/types'
  import { api } from '../api'
  import { app } from '../state.svelte'
  import { formatCalendarDate, formatMoney, lineAmountMicros } from '../format'
  import InvoiceItemRow from './InvoiceItemRow.svelte'
  import TaskPicker from './TaskPicker.svelte'

  let { invoiceId }: { invoiceId: string } = $props()

  let invoice = $state<Invoice | null>(null)
  let items = $state<InvoiceItem[]>([])
  let number = $state('')
  let poNumber = $state('')
  let from = $state<InvoiceParty>({ name: '', email: '', address: '', phone: '' })
  let to = $state<InvoiceParty>({ name: '', email: '', address: '', phone: '' })
  let notes = $state('')
  let picking = $state(false)
  let confirmingDelete = $state(false)
  let pastSide = $state<InvoiceSide | null>(null)
  let pastParties = $state<PastInvoiceParty[]>([])

  const totalMicros = $derived(items.reduce((sum, i) => sum + lineAmountMicros(i.quantity, i.unitPriceMicros), 0))

  $effect(() => {
    void app.version
    const id = invoiceId
    api
      .getInvoice(id)
      .then((result) => {
        if (id !== invoiceId) return
        if (!invoice) {
          number = result.invoice.number
          poNumber = result.invoice.poNumber
          from = { ...result.invoice.from }
          to = { ...result.invoice.to }
          notes = result.invoice.notes
        }
        invoice = result.invoice
        items = result.items
      })
      .catch(() => {})
  })

  function saveNumber() {
    if (!invoice) return
    if (!number.trim()) number = invoice.number
    else if (number !== invoice.number) app.updateInvoice(invoiceId, { number })
  }

  function saveParty(side: InvoiceSide, field: keyof InvoiceParty) {
    const value = (side === 'from' ? from : to)[field]
    if (invoice && value !== invoice[side][field]) app.updateInvoice(invoiceId, { [side]: { [field]: value } })
  }

  async function togglePast(side: InvoiceSide) {
    if (pastSide === side) {
      pastSide = null
      return
    }
    pastParties = await api.listPastInvoiceParties(side, invoiceId)
    pastSide = side
  }

  function usePast(side: InvoiceSide, party: InvoiceParty) {
    if (side === 'from') from = { ...party }
    else to = { ...party }
    pastSide = null
    app.updateInvoice(invoiceId, { [side]: { ...party } })
  }

  function closePastOnOutsideClick(e: MouseEvent) {
    if (pastSide && !(e.target as Element).closest('[data-past-menu]')) pastSide = null
  }

  const blurOnEnter = (e: KeyboardEvent) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()
</script>

<svelte:window onclick={closePastOnOutsideClick} />

{#snippet partyFields(side: InvoiceSide, label: string, party: InvoiceParty)}
  <div class="flex flex-col gap-1.5" data-testid={`invoice-${side}`}>
    <div class="flex items-center h-6 relative" data-past-menu>
      <span class="text-xs opacity-80">{label}</span>
      <button class="btn btn-ghost btn-xs ml-auto opacity-70" data-testid={`invoice-${side}-past`} onclick={() => togglePast(side)}>
        <i class="ph ph-clock-counter-clockwise text-sm"></i>Past
      </button>
      {#if pastSide === side}
        <div
          class="absolute right-0 top-full mt-1 z-20 w-96 max-h-80 overflow-y-auto rounded-lg border border-base-content/10 bg-base-200 shadow-lg p-1"
          data-testid="past-parties"
        >
          {#each pastParties as past}
            <button
              class="w-full text-left rounded-md px-2 py-1.5 hover:bg-base-300 flex gap-3"
              data-testid="past-party"
              onclick={() => usePast(side, past.party)}
            >
              <div class="min-w-0 flex-1">
                <div class={['text-sm truncate', !past.party.name && 'opacity-40']}>{past.party.name || 'No name'}</div>
                {#if past.party.email || past.party.phone}
                  <div class="text-xs opacity-60 truncate">{[past.party.email, past.party.phone].filter(Boolean).join(' · ')}</div>
                {/if}
                {#if past.party.address}
                  <div class="text-xs opacity-60 truncate">{past.party.address.replace(/\s*\n\s*/g, ', ')}</div>
                {/if}
              </div>
              <div class="text-xs opacity-50 text-right shrink-0 whitespace-nowrap" data-testid="past-party-source">
                {past.invoiceNumber}
                <div>{formatCalendarDate(past.issueDate)}</div>
              </div>
            </button>
          {:else}
            <div class="px-2 py-3 text-xs opacity-50 text-center" data-testid="no-past-parties">No past values</div>
          {/each}
        </div>
      {/if}
    </div>
    <input
      class="input input-sm w-full"
      placeholder="Name"
      bind:value={party.name}
      data-testid={`invoice-${side}-name`}
      onchange={() => saveParty(side, 'name')}
      onkeydown={blurOnEnter}
    />
    <input
      type="email"
      class="input input-sm w-full"
      placeholder="Email"
      bind:value={party.email}
      data-testid={`invoice-${side}-email`}
      onchange={() => saveParty(side, 'email')}
      onkeydown={blurOnEnter}
    />
    <input
      type="tel"
      class="input input-sm w-full"
      placeholder="Phone"
      bind:value={party.phone}
      data-testid={`invoice-${side}-phone`}
      onchange={() => saveParty(side, 'phone')}
      onkeydown={blurOnEnter}
    />
    <textarea
      class="textarea textarea-sm w-full min-h-16"
      placeholder="Address"
      bind:value={party.address}
      data-testid={`invoice-${side}-address`}
      onchange={() => saveParty(side, 'address')}
    ></textarea>
  </div>
{/snippet}

{#if invoice}
  <div class="px-6 py-5 max-w-4xl flex flex-col gap-4" data-testid="invoice-editor">
    <div class="flex items-center gap-3">
      <i class="ph ph-file-text text-xl opacity-60"></i>
      <input
        class="bg-transparent text-xl font-semibold outline-none border-b border-transparent focus:border-base-content/20 min-w-0 w-56"
        bind:value={number}
        data-testid="invoice-number"
        onchange={saveNumber}
        onkeydown={blurOnEnter}
      />
      <div class="ml-auto text-right text-xs opacity-60 shrink-0">
        Total
        <div class="text-base font-semibold tabular-nums opacity-100" data-testid="invoice-total">{formatMoney(totalMicros)}</div>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4">
      {@render partyFields('from', 'From', from)}
      {@render partyFields('to', 'To', to)}
    </div>

    <div class="grid grid-cols-3 gap-3">
      <label class="flex flex-col gap-1 text-xs opacity-80">
        PO number
        <input
          class="input input-sm w-full"
          bind:value={poNumber}
          data-testid="invoice-po-number"
          onchange={() => app.updateInvoice(invoiceId, { poNumber })}
          onkeydown={blurOnEnter}
        />
      </label>
      <label class="flex flex-col gap-1 text-xs opacity-80">
        Issued
        <input
          type="date"
          class="input input-sm w-full"
          value={invoice.issueDate}
          data-testid="invoice-issue-date"
          onchange={(e) => e.currentTarget.value && app.updateInvoice(invoiceId, { issueDate: e.currentTarget.value })}
        />
      </label>
      <label class="flex flex-col gap-1 text-xs opacity-80">
        Due
        <input
          type="date"
          class="input input-sm w-full"
          value={invoice.dueDate ?? ''}
          data-testid="invoice-due-date"
          onchange={(e) => app.updateInvoice(invoiceId, { dueDate: e.currentTarget.value || null })}
        />
      </label>
    </div>

    <div class="border border-base-content/10 rounded-lg overflow-hidden">
      <table class="table table-sm [&_td]:py-1 [&_td]:px-2">
        <thead>
          <tr class="text-xs opacity-60">
            <th>Description</th>
            <th class="text-right">Units</th>
            <th class="text-right">Amount per unit</th>
            <th class="text-right">Amount</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {#each items as item (item.id)}
            <InvoiceItemRow {item} />
          {:else}
            <tr><td colspan="5" class="py-8 text-center opacity-40" data-testid="no-items">No line items yet</td></tr>
          {/each}
        </tbody>
        <tfoot>
          <tr class="text-sm">
            <td colspan="3" class="text-right font-normal opacity-70">Total</td>
            <td class="text-right tabular-nums font-semibold text-base-content">{formatMoney(totalMicros)}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div class="flex items-center gap-2 -mt-2">
      <button class="btn btn-ghost btn-sm" data-testid="add-tasks" onclick={() => (picking = true)}>
        <i class="ph ph-list-plus text-base"></i>Add tasks
      </button>
      <button class="btn btn-ghost btn-sm" data-testid="add-item" onclick={() => app.addInvoiceItem(invoiceId)}>
        <i class="ph ph-plus text-base"></i>Add line
      </button>
    </div>

    <textarea
      class="textarea textarea-sm w-full min-h-20"
      placeholder="Notes shown on the invoice"
      bind:value={notes}
      data-testid="invoice-notes"
      onblur={() => notes !== invoice?.notes && app.updateInvoice(invoiceId, { notes })}
    ></textarea>

    <div class="flex items-center gap-2 pt-2">
      {#if confirmingDelete}
        <span class="text-xs opacity-70">Delete this invoice? Its tasks can be invoiced again.</span>
        <button class="btn btn-ghost btn-xs text-error" data-testid="invoice-delete-confirm" onclick={() => app.deleteInvoice(invoiceId)}>Delete</button>
        <button class="btn btn-ghost btn-xs" onclick={() => (confirmingDelete = false)}>Cancel</button>
      {:else}
        <button class="btn btn-ghost btn-xs text-error opacity-70" data-testid="invoice-delete" onclick={() => (confirmingDelete = true)}>
          <i class="ph ph-trash text-base"></i>Delete invoice
        </button>
      {/if}
    </div>
  </div>

  {#if picking}
    <TaskPicker {invoiceId} onclose={() => (picking = false)} />
  {/if}
{/if}
