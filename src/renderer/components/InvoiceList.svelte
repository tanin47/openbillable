<script lang="ts">
  import { app } from '../state.svelte'
  import { formatCalendarDate, formatMoney } from '../format'

  const totalMicros = $derived(app.invoices.reduce((sum, i) => sum + i.totalMicros, 0))
</script>

<div class="p-3 max-w-4xl">
  <div class="flex items-center gap-3">
    <h1 class="text-xl font-semibold" data-testid="view-title">Invoices</h1>
    {#if app.invoices.length}
      <span class="text-xs opacity-50">{app.invoices.length} · {formatMoney(totalMicros)}</span>
    {/if}
    <button class="btn btn-sm ml-auto" data-testid="new-invoice" onclick={() => app.createInvoice()}>
      <i class="ph ph-plus text-base"></i>New invoice
    </button>
  </div>

  {#if app.invoices.length}
    <table class="table table-sm mt-4" data-testid="invoice-list">
      <thead>
        <tr class="text-xs opacity-60">
          <th>Number</th>
          <th>Bill to</th>
          <th>Issued</th>
          <th>Due</th>
          <th class="text-right">Items</th>
          <th class="text-right">Total</th>
        </tr>
      </thead>
      <tbody>
        {#each app.invoices as invoice (invoice.id)}
          <tr
            class="hover:bg-base-200 cursor-pointer text-[13px]"
            data-testid="invoice-row"
            data-invoice={invoice.number}
            onclick={() => app.show({ kind: 'invoice', invoiceId: invoice.id })}
          >
            <td class="font-medium">{invoice.number}</td>
            <td class={['truncate max-w-48', !invoice.toName && 'opacity-40']}>{invoice.toName || '—'}</td>
            <td class="opacity-70 whitespace-nowrap">{formatCalendarDate(invoice.issueDate)}</td>
            <td class="opacity-70 whitespace-nowrap">{invoice.dueDate ? formatCalendarDate(invoice.dueDate) : '—'}</td>
            <td class="text-right tabular-nums opacity-70">{invoice.itemCount}</td>
            <td class="text-right tabular-nums font-medium" data-testid="invoice-row-total">{formatMoney(invoice.totalMicros)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {:else}
    <div class="py-16 flex flex-col items-center gap-2 text-[13px] opacity-40" data-testid="no-invoices">
      <i class="ph ph-receipt text-4xl"></i>
      No invoices yet
    </div>
  {/if}
</div>
