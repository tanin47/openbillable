<script lang="ts">
  import type { Invoice, InvoiceItem } from '../../shared/types'
  import { api } from '../api'
  import { app } from '../state.svelte'
  import { formatMoney, lineAmountMicros } from '../format'
  import InvoiceItemRow from './InvoiceItemRow.svelte'
  import TaskPicker from './TaskPicker.svelte'

  let { invoiceId }: { invoiceId: string } = $props()

  let invoice = $state<Invoice | null>(null)
  let items = $state<InvoiceItem[]>([])
  let number = $state('')
  let client = $state('')
  let notes = $state('')
  let picking = $state(false)
  let confirmingDelete = $state(false)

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
          client = result.invoice.client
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

  const blurOnEnter = (e: KeyboardEvent) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()
</script>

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

    <div class="grid grid-cols-[2fr_1fr_1fr] gap-3">
      <label class="flex flex-col gap-1 text-xs opacity-80">
        Bill to
        <input
          class="input input-sm w-full"
          placeholder="Client name"
          bind:value={client}
          data-testid="invoice-client"
          onchange={() => app.updateInvoice(invoiceId, { client })}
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
