<script lang="ts">
  import { untrack } from 'svelte'
  import type { InvoiceItem } from '../../shared/types'
  import { app } from '../state.svelte'
  import { formatMoney, formatPlainMoney, formatQuantity, lineAmountMicros, parseMoney } from '../format'

  let { item }: { item: InvoiceItem } = $props()

  let description = $state(untrack(() => item.description))
  let quantity = $state(untrack(() => formatQuantity(item.quantity)))
  let rate = $state(untrack(() => formatPlainMoney(item.unitPriceMicros)))

  const parsedQuantity = $derived(Number(quantity.trim() === '' ? NaN : quantity))
  const parsedRateMicros = $derived(parseMoney(rate))
  const amount = $derived(
    Number.isFinite(parsedQuantity) && Number.isFinite(parsedRateMicros) ? lineAmountMicros(parsedQuantity, parsedRateMicros) : null,
  )
  const task = $derived(app.tasks.find((t) => t.id === item.taskId) ?? null)
  const otherInvoices = $derived(task?.invoices.filter((i) => i.id !== item.invoiceId) ?? [])

  function saveDescription() {
    if (description !== item.description) app.updateInvoiceItem(item.id, { description })
  }

  function saveQuantity() {
    if (!Number.isFinite(parsedQuantity)) {
      quantity = formatQuantity(item.quantity)
      return
    }
    quantity = formatQuantity(parsedQuantity)
    const rounded = Number(quantity)
    if (rounded !== item.quantity) app.updateInvoiceItem(item.id, { quantity: rounded })
  }

  function saveRate() {
    if (!Number.isFinite(parsedRateMicros)) {
      rate = formatPlainMoney(item.unitPriceMicros)
      return
    }
    rate = formatPlainMoney(parsedRateMicros)
    if (parsedRateMicros !== item.unitPriceMicros) app.updateInvoiceItem(item.id, { unitPriceMicros: parsedRateMicros })
  }

  const field = 'bg-transparent px-1.5 py-0.5 border border-transparent hover:border-base-content/15 focus:border-base-content/30 focus:bg-base-100 outline-none'

  const blurOnEnter = (e: KeyboardEvent) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()
</script>

<tr class="group text-[13px]" data-testid="invoice-item">
  <td class="w-full">
    <div class="flex items-center gap-1">
      {#if item.taskId}
        <button
          class="btn btn-ghost btn-xs btn-square shrink-0 opacity-50 hover:opacity-100"
          title={task ? `Open task: ${task.title}` : 'Imported from a deleted task'}
          disabled={!task}
          data-testid="item-task"
          onclick={() => task && app.revealTask(task.id)}
        >
          <i class="ph ph-check-square text-base"></i>
        </button>
      {/if}
      <input
        class="{field} w-full min-w-0"
        placeholder="Description"
        bind:value={description}
        data-testid="item-description"
        onchange={saveDescription}
        onkeydown={blurOnEnter}
      />
    </div>
    {#if otherInvoices.length}
      <div class="flex flex-wrap items-center gap-x-1 pl-8.5 text-xs text-warning/80" data-testid="item-other-invoices">
        <i class="ph ph-warning"></i>Also on
        {#each otherInvoices as invoice, i (invoice.id)}
          <span
            ><button class="hover:underline" data-testid="item-other-invoice" onclick={() => app.show({ kind: 'invoice', invoiceId: invoice.id })}
              >{invoice.number}</button
            >{i < otherInvoices.length - 1 ? ',' : ''}</span
          >
        {/each}
      </div>
    {/if}
  </td>
  <td>
    <input
      class="{field} w-20 text-right tabular-nums"
      inputmode="decimal"
      bind:value={quantity}
      data-testid="item-quantity"
      onchange={saveQuantity}
      onkeydown={blurOnEnter}
    />
  </td>
  <td>
    <label class={[field, 'flex items-center gap-0.5 w-28 tabular-nums focus-within:border-base-content/30 focus-within:bg-base-100']}>
      <span class="opacity-50">$</span>
      <input class="text-right w-full min-w-0 bg-transparent outline-none" inputmode="decimal" bind:value={rate} data-testid="item-rate" onchange={saveRate} onkeydown={blurOnEnter} />
    </label>
  </td>
  <td class="text-right tabular-nums whitespace-nowrap" data-testid="item-amount">{amount === null ? '—' : formatMoney(amount)}</td>
  <td class="w-0">
    <button
      class="btn btn-ghost btn-xs btn-square opacity-0 group-hover:opacity-70 text-error"
      title="Remove line"
      data-testid="item-delete"
      onclick={() => app.deleteInvoiceItem(item.id)}
    >
      <i class="ph ph-trash text-base"></i>
    </button>
  </td>
</tr>
