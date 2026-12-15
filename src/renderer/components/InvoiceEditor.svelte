<script lang="ts">
  import type { Invoice, InvoiceItem, InvoiceParty, InvoiceSender, InvoiceSide, PastInvoiceParty } from '../../shared/types'
  import { api } from '../api'
  import { COMING_SOON_PROVIDERS } from '../providers'
  import { app } from '../state.svelte'
  import { formatCalendarDate, formatMoney, lineAmountMicros } from '../format'
  import InvoiceItemRow from './InvoiceItemRow.svelte'
  import TaskPicker from './TaskPicker.svelte'

  let { invoiceId }: { invoiceId: string } = $props()

  let invoice = $state<Invoice | null>(null)
  let items = $state<InvoiceItem[]>([])
  let number = $state('')
  let poNumber = $state('')
  let from = $state<InvoiceSender>({ name: '', email: '', address: '', phone: '', logo: '' })
  let to = $state<InvoiceParty>({ name: '', email: '', address: '', phone: '' })
  let notes = $state('')
  let picking = $state(false)
  let confirmingDelete = $state(false)
  let pastSide = $state<InvoiceSide | null>(null)
  let pastParties = $state<PastInvoiceParty[]>([])
  let exporting = $state(false)
  let sendMenuOpen = $state(false)
  let logoInput = $state<HTMLInputElement>()

  const PROVIDERS = [{ id: 'mercury', name: 'Mercury', icon: 'ph-bank' }] as const

  const lastSend = $derived(invoice?.sends.at(-1) ?? null)
  const lastSendUrl = $derived(
    lastSend?.provider === 'mercury'
      ? `https://${app.integrations?.mercury.sandbox ? 'sandbox' : 'app'}.mercury.com/invoicing?id=${encodeURIComponent(lastSend.externalId)}`
      : null,
  )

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

  function usePast(side: InvoiceSide, party: PastInvoiceParty['party']) {
    if (side === 'from') from = { logo: '', ...party }
    else to = { name: party.name, email: party.email, address: party.address, phone: party.phone }
    pastSide = null
    app.updateInvoice(invoiceId, { [side]: $state.snapshot(side === 'from' ? from : to) })
  }

  async function readLogo(file: File): Promise<string> {
    const MAX_WIDTH = 800
    const MAX_HEIGHT = 400
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  }

  async function chooseLogo(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!file) return
    try {
      from.logo = await readLogo(file)
    } catch {
      app.error = "Couldn't read that image"
      return
    }
    app.updateInvoice(invoiceId, { from: { logo: from.logo } })
  }

  function removeLogo() {
    from.logo = ''
    app.updateInvoice(invoiceId, { from: { logo: '' } })
  }

  async function exportPdf() {
    exporting = true
    try {
      await app.exportInvoicePdf(invoiceId)
    } finally {
      exporting = false
    }
  }

  function sendTo(provider: (typeof PROVIDERS)[number]) {
    sendMenuOpen = false
    void app.sendInvoiceTo(invoiceId, provider.id)
  }

  function closeMenusOnOutsideClick(e: MouseEvent) {
    const target = e.target as Element
    if (pastSide && !target.closest('[data-past-menu]')) pastSide = null
    if (sendMenuOpen && !target.closest('[data-send-menu]')) sendMenuOpen = false
  }

  const blurOnEnter = (e: KeyboardEvent) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()
</script>

<svelte:window onclick={closeMenusOnOutsideClick} />

{#snippet partyFields(side: InvoiceSide, label: string, party: InvoiceParty)}
  <div class="flex flex-col gap-1.5" data-testid={`invoice-${side}`}>
    <div class="flex items-center h-6 relative" data-past-menu>
      <span class="text-[13px] opacity-80">{label}</span>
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
              {#if past.party.logo}
                <img src={past.party.logo} alt="" class="h-8 w-12 object-contain shrink-0" />
              {/if}
              <div class="min-w-0 flex-1">
                <div class={['text-[13px] truncate', !past.party.name && 'opacity-40']}>{past.party.name || 'No name'}</div>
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
      class="input input-sm text-[13px] w-full"
      placeholder="Name"
      bind:value={party.name}
      data-testid={`invoice-${side}-name`}
      onchange={() => saveParty(side, 'name')}
      onkeydown={blurOnEnter}
    />
    <input
      type="email"
      class="input input-sm text-[13px] w-full"
      placeholder="Email"
      bind:value={party.email}
      data-testid={`invoice-${side}-email`}
      onchange={() => saveParty(side, 'email')}
      onkeydown={blurOnEnter}
    />
    <input
      type="tel"
      class="input input-sm text-[13px] w-full"
      placeholder="Phone"
      bind:value={party.phone}
      data-testid={`invoice-${side}-phone`}
      onchange={() => saveParty(side, 'phone')}
      onkeydown={blurOnEnter}
    />
    <textarea
      class="textarea textarea-sm text-[13px] w-full min-h-16"
      placeholder="Address"
      bind:value={party.address}
      data-testid={`invoice-${side}-address`}
      onchange={() => saveParty(side, 'address')}
    ></textarea>
    {#if side === 'from'}
      <input type="file" accept="image/*" class="hidden" bind:this={logoInput} data-testid="invoice-logo-input" onchange={chooseLogo} />
      {#if from.logo}
        <div class="flex items-center gap-2">
          <img src={from.logo} alt="Logo" class="max-h-14 max-w-48 object-contain rounded" data-testid="invoice-logo" />
          <button class="btn btn-ghost btn-xs opacity-70" data-testid="invoice-logo-change" onclick={() => logoInput?.click()}>Change</button>
          <button class="btn btn-ghost btn-xs opacity-70" data-testid="invoice-logo-remove" onclick={removeLogo}>
            <i class="ph ph-trash text-sm"></i>Remove
          </button>
        </div>
      {:else}
        <button class="inline-flex items-center gap-1 self-start text-xs opacity-70 hover:opacity-100 cursor-pointer" data-testid="invoice-logo-add" onclick={() => logoInput?.click()}>
          <i class="ph ph-image text-sm"></i>Add logo
        </button>
      {/if}
    {/if}
  </div>
{/snippet}

{#if invoice}
  <div class="p-3 max-w-4xl flex flex-col gap-4" data-testid="invoice-editor">
    <div class="flex items-center gap-3">
      <i class="ph ph-file-text text-xl opacity-60"></i>
      <input
        class="bg-transparent text-xl font-semibold outline-none border-b border-transparent focus:border-base-content/20 min-w-0 w-56"
        bind:value={number}
        data-testid="invoice-number"
        onchange={saveNumber}
        onkeydown={blurOnEnter}
      />
      {#if lastSend}
        <svelte:element
          this={lastSendUrl ? 'a' : 'span'}
          href={lastSendUrl}
          target={lastSendUrl ? '_blank' : undefined}
          class={['ml-auto text-xs opacity-60 flex items-center gap-1', lastSendUrl && 'link link-hover hover:opacity-100']}
          data-testid="invoice-sent"
        >
          <i class="ph ph-check-circle text-sm"></i>Sent to {PROVIDERS.find((p) => p.id === lastSend.provider)?.name} on {new Date(
            lastSend.sentAt,
          ).toLocaleDateString()}
          {#if lastSendUrl}<i class="ph ph-arrow-square-out text-sm"></i>{/if}
        </svelte:element>
      {/if}
      <button class={['btn btn-ghost btn-sm', !lastSend && 'ml-auto']} data-testid="invoice-pdf" disabled={exporting} onclick={exportPdf}>
        <i class="ph ph-file-pdf text-base"></i>{exporting ? 'Generating…' : 'Download PDF'}
      </button>
      <div class="relative" data-send-menu>
        <button class="btn btn-ghost btn-sm" data-testid="invoice-send" onclick={() => (sendMenuOpen = !sendMenuOpen)}>
          <i class="ph ph-paper-plane-tilt text-base"></i>Send to<i class="ph ph-caret-down text-xs opacity-60"></i>
        </button>
        {#if sendMenuOpen}
          <div
            class="absolute right-0 top-full mt-1 z-20 w-64 rounded-lg border border-base-content/10 bg-base-200 shadow-lg p-1"
            data-testid="send-menu"
          >
            {#each PROVIDERS as provider (provider.id)}
              <button
                class="w-full text-left rounded-md px-2 py-1.5 flex items-center gap-2 hover:bg-base-300"
                data-testid={`send-${provider.id}`}
                onclick={() => sendTo(provider)}
              >
                <i class="ph {provider.icon} text-base opacity-70"></i>
                <span class="flex-1">{provider.name}</span>
              </button>
            {/each}
            {#each COMING_SOON_PROVIDERS as provider (provider.id)}
              <button class="w-full text-left rounded-md px-2 py-1.5 flex items-center gap-2 opacity-40 cursor-default" data-testid={`send-${provider.id}`} disabled>
                <i class="ph ph-receipt text-base opacity-70"></i>
                <span class="flex-1">{provider.name}</span>
                <span class="text-xs whitespace-nowrap">Coming soon</span>
              </button>
            {/each}
          </div>
        {/if}
      </div>
    </div>

    <div class="grid grid-cols-2 gap-4">
      {@render partyFields('from', 'From', from)}
      {@render partyFields('to', 'To', to)}
    </div>

    <div class="grid grid-cols-3 gap-3">
      <label class="flex flex-col gap-1 text-[13px] opacity-80">
        PO number
        <input
          class="input input-sm text-[13px] w-full"
          bind:value={poNumber}
          data-testid="invoice-po-number"
          onchange={() => app.updateInvoice(invoiceId, { poNumber })}
          onkeydown={blurOnEnter}
        />
      </label>
      <label class="flex flex-col gap-1 text-[13px] opacity-80">
        Issued
        <input
          type="date"
          class="input input-sm text-[13px] w-full"
          value={invoice.issueDate}
          data-testid="invoice-issue-date"
          onchange={(e) => e.currentTarget.value && app.updateInvoice(invoiceId, { issueDate: e.currentTarget.value })}
        />
      </label>
      <label class="flex flex-col gap-1 text-[13px] opacity-80">
        Due
        <input
          type="date"
          class="input input-sm text-[13px] w-full"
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
            <tr class="text-[13px]"><td colspan="5" class="py-8 text-center opacity-40" data-testid="no-items">No line items yet</td></tr>
          {/each}
        </tbody>
        <tfoot>
          <tr class="text-[13px]">
            <td colspan="3" class="text-right font-normal opacity-70">Total</td>
            <td class="text-right tabular-nums font-semibold text-base-content" data-testid="invoice-total">{formatMoney(totalMicros)}</td>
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
      class="textarea textarea-sm text-[13px] w-full min-h-20"
      placeholder="Notes shown on the invoice"
      bind:value={notes}
      data-testid="invoice-notes"
      onblur={() => notes !== invoice?.notes && app.updateInvoice(invoiceId, { notes })}
    ></textarea>

    <div class="flex items-center gap-2 pt-2">
      {#if confirmingDelete}
        <span class="text-[13px] opacity-70">Delete this invoice? Its tasks can be invoiced again.</span>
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
