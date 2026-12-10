<script lang="ts">
  import { untrack } from 'svelte'
  import type { InvoiceItem } from '../../shared/types'
  import { app } from '../state.svelte'
  import { formatMoney, formatQuantity, lineAmountCents } from '../format'

  let { item }: { item: InvoiceItem } = $props()

  let description = $state(untrack(() => item.description))
  let quantity = $state(untrack(() => formatQuantity(item.quantity)))
  let rate = $state(untrack(() => (item.unitPriceCents / 100).toFixed(2)))

  const parsedQuantity = $derived(Number(quantity.trim() === '' ? NaN : quantity))
  const parsedRateCents = $derived.by(() => {
    const value = rate.replace(/[$,\s]/g, '')
    return value === '' ? NaN : Math.round(Number(value) * 100)
  })
  const amount = $derived(
    Number.isFinite(parsedQuantity) && Number.isFinite(parsedRateCents) ? lineAmountCents(parsedQuantity, parsedRateCents) : null,
  )
  const task = $derived(app.tasks.find((t) => t.id === item.taskId) ?? null)

  function saveDescription() {
    if (description !== item.description) app.updateInvoiceItem(item.id, { description })
  }

  function saveQuantity() {
    if (!Number.isFinite(parsedQuantity)) {
      quantity = formatQuantity(item.quantity)
      return
    }
    quantity = formatQuantity(parsedQuantity)
    if (parsedQuantity !== item.quantity) app.updateInvoiceItem(item.id, { quantity: parsedQuantity })
  }

  function saveRate() {
    if (!Number.isFinite(parsedRateCents)) {
      rate = (item.unitPriceCents / 100).toFixed(2)
      return
    }
    rate = (parsedRateCents / 100).toFixed(2)
    if (parsedRateCents !== item.unitPriceCents) app.updateInvoiceItem(item.id, { unitPriceCents: parsedRateCents })
  }

  const field = 'bg-transparent px-1.5 py-0.5 border border-transparent hover:border-base-content/15 focus:border-base-content/30 focus:bg-base-100 outline-none'

  const blurOnEnter = (e: KeyboardEvent) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()
</script>

<tr class="group" data-testid="invoice-item">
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
  </td>
  <td>
    <input
      class="{field} w-16 text-right tabular-nums"
      inputmode="decimal"
      bind:value={quantity}
      data-testid="item-quantity"
      onchange={saveQuantity}
      onkeydown={blurOnEnter}
    />
  </td>
  <td>
    <label class={[field, 'flex items-center gap-0.5 w-24 tabular-nums focus-within:border-base-content/30 focus-within:bg-base-100']}>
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
