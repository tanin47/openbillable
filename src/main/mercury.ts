import type { Invoice, InvoiceItem, MercuryAccount, MercurySendOptions } from '../shared/types'

const PRODUCTION_URL = 'https://api.mercury.com/api/v1'
const SANDBOX_URL = 'https://api-sandbox.mercury.com/api/v1'
const PAGE_SIZE = 1000

interface MercuryCustomer {
  id: string
  name: string
  email: string
}

interface MercuryRawAccount {
  id: string
  name?: string
  nickname?: string | null
  accountNumber?: string
  kind?: string
  status?: string
}

export function createMercury(fetchFn: typeof fetch, apiKey: string, sandbox: boolean) {
  const baseUrl = sandbox ? SANDBOX_URL : PRODUCTION_URL

  const request = async <T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> => {
    let response: Response
    try {
      response = await fetchFn(baseUrl + path, {
        method,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch {
      throw new Error("Couldn't reach Mercury. Check your internet connection.")
    }
    const text = await response.text()
    let json: unknown = null
    try {
      json = text ? JSON.parse(text) : null
    } catch {}
    if (!response.ok) {
      if (response.status === 401) throw new Error('Mercury rejected the API key. Check it in Settings.')
      const error = json as { errors?: { message?: string }; message?: string } | null
      const detail = error?.errors?.message ?? error?.message ?? text.slice(0, 200)
      throw new Error(`Mercury returned an error (${response.status})${detail ? `: ${detail}` : ''}`)
    }
    return json as T
  }

  const findCustomer = async (email: string): Promise<MercuryCustomer | null> => {
    let startAfter = ''
    for (;;) {
      const query = new URLSearchParams({ limit: String(PAGE_SIZE), ...(startAfter && { start_after: startAfter }) })
      const { customers } = await request<{ customers: MercuryCustomer[] }>('GET', `/ar/customers?${query}`)
      const match = customers.find((c) => c.email?.toLowerCase() === email.toLowerCase())
      if (match) return match
      if (customers.length < PAGE_SIZE) return null
      startAfter = customers[customers.length - 1].id
    }
  }

  return {
    async listAccounts(): Promise<MercuryAccount[]> {
      const { accounts } = await request<{ accounts: MercuryRawAccount[] }>('GET', '/accounts')
      return accounts
        .filter((a) => (!a.kind || ['checking', 'savings'].includes(a.kind.toLowerCase())) && (!a.status || a.status.toLowerCase() === 'active'))
        .map((a) => {
          const name = a.nickname || a.name || 'Account'
          const last4 = a.accountNumber?.slice(-4)
          return { id: a.id, name: last4 ? `${name} ••${last4}` : name }
        })
    },

    async createInvoice(invoice: Invoice, items: InvoiceItem[], options: MercurySendOptions): Promise<string> {
      const email = invoice.to.email.trim()
      const customer =
        (await findCustomer(email)) ??
        (await request<MercuryCustomer>('POST', '/ar/customers', { name: invoice.to.name.trim(), email }))
      const created = await request<{ id: string }>('POST', '/ar/invoices', {
        customerId: customer.id,
        destinationAccountId: options.accountId,
        invoiceNumber: invoice.number,
        invoiceDate: invoice.issueDate,
        dueDate: invoice.dueDate,
        lineItems: items.map((i) => ({ name: i.description.trim(), quantity: i.quantity, unitPrice: i.unitPriceMicros / 1e6 })),
        ccEmails: [],
        creditCardEnabled: false,
        achDebitEnabled: options.achDebitEnabled,
        useRealAccountNumber: false,
        sendEmailOption: options.sendEmail ? 'SendNow' : 'DontSend',
      })
      return created.id
    },
  }
}
