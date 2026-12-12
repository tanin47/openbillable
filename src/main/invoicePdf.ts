import { BrowserWindow } from 'electron'
import { formatCalendarDate, formatMoney, formatQuantity, lineAmountMicros } from '../shared/format'
import type { Invoice, InvoiceItem, InvoiceParty } from '../shared/types'

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function party(label: string | null, p: InvoiceParty): string {
  const lines = [
    p.name && `<div class="name">${escape(p.name)}</div>`,
    p.address && `<div class="address">${escape(p.address)}</div>`,
    p.email && `<div>${escape(p.email)}</div>`,
    p.phone && `<div>${escape(p.phone)}</div>`,
  ].filter(Boolean)
  if (lines.length === 0) return ''
  return `<div class="party">${label ? `<div class="label">${label}</div>` : ''}${lines.join('')}</div>`
}

export function renderInvoiceHtml(invoice: Invoice, items: InvoiceItem[]): string {
  const total = items.reduce((sum, i) => sum + lineAmountMicros(i.quantity, i.unitPriceMicros), 0)
  const meta = [
    ['Invoice number', invoice.number],
    ['PO number', invoice.poNumber],
    ['Issued', formatCalendarDate(invoice.issueDate)],
    ['Due', invoice.dueDate ? formatCalendarDate(invoice.dueDate) : ''],
  ].filter(([, value]) => value)
  const rows = items
    .map(
      (i) => `<tr>
        <td class="description">${escape(i.description)}</td>
        <td class="num">${formatQuantity(i.quantity)}</td>
        <td class="num">${formatMoney(i.unitPriceMicros)}</td>
        <td class="num">${formatMoney(lineAmountMicros(i.quantity, i.unitPriceMicros))}</td>
      </tr>`,
    )
    .join('')

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>${escape(invoice.number)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font: 10pt/1.45 -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; color: #1f2328; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24pt; margin-bottom: 28pt; }
  .logo { max-height: 56pt; max-width: 200pt; display: block; margin-bottom: 12pt; }
  h1 { margin: 0 0 8pt; font-size: 22pt; font-weight: 600; letter-spacing: 0.04em; text-align: right; }
  .meta { border-collapse: collapse; margin-left: auto; }
  .meta td { padding: 1pt 0 1pt 12pt; text-align: right; }
  .meta td:first-child { color: #6e7781; }
  .parties { display: flex; gap: 24pt; margin-bottom: 28pt; }
  .parties .party { flex: 1; }
  .header .party { max-width: 260pt; }
  .label { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.08em; color: #6e7781; margin-bottom: 4pt; }
  .name { font-weight: 600; }
  .address, .description, .notes { white-space: pre-line; }
  table.items { width: 100%; border-collapse: collapse; }
  .items th { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.08em; color: #6e7781; font-weight: 500; text-align: left; padding: 6pt 8pt; border-bottom: 1pt solid #d0d7de; }
  .items td { padding: 7pt 8pt; border-bottom: 0.5pt solid #eaeef2; vertical-align: top; }
  .items tr { break-inside: avoid; }
  .items th:first-child { width: 55%; }
  .items .num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .total { display: flex; justify-content: flex-end; gap: 24pt; padding: 10pt 8pt; font-size: 12pt; font-weight: 600; break-inside: avoid; }
  .total span:first-child { color: #6e7781; font-weight: 400; }
  .notes-section { margin-top: 24pt; break-inside: avoid; }
  .notes { color: #424a53; }
</style>
</head>
<body>
  <div class="header">
    <div>
      ${invoice.from.logo ? `<img class="logo" src="${escape(invoice.from.logo)}">` : ''}
      ${party(null, invoice.from)}
    </div>
    <div>
      <h1>INVOICE</h1>
      <table class="meta">${meta.map(([k, v]) => `<tr><td>${k}</td><td>${escape(v)}</td></tr>`).join('')}</table>
    </div>
  </div>
  <div class="parties">${party('Bill to', invoice.to)}</div>
  <table class="items">
    <thead><tr><th>Description</th><th class="num">Units</th><th class="num">Amount per unit</th><th class="num">Amount</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="total"><span>Total</span><span>${formatMoney(total)}</span></div>
  ${invoice.notes.trim() ? `<div class="notes-section"><div class="label">Notes</div><div class="notes">${escape(invoice.notes.trim())}</div></div>` : ''}
</body>
</html>`
}

export async function renderInvoicePdf(invoice: Invoice, items: InvoiceItem[]): Promise<Buffer> {
  const win = new BrowserWindow({ show: false, webPreferences: { javascript: false, sandbox: true } })
  try {
    await win.loadURL(`data:text/html;charset=utf-8;base64,${Buffer.from(renderInvoiceHtml(invoice, items)).toString('base64')}`)
    return await win.webContents.printToPDF({
      pageSize: 'Letter',
      printBackground: true,
      margins: { top: 0.6, bottom: 0.6, left: 0.6, right: 0.6 },
    })
  } finally {
    win.destroy()
  }
}
