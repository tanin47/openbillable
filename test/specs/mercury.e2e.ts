import { $, $$, browser, expect } from '@wdio/globals'
import { byTestId, closeSettings, openSettings, resetApp, waitForAnimations } from '../pageobjects/app.ts'

type FakeMercury = {
    requests: { method: string; url: string; authorization: string; body: Record<string, unknown> | null }[]
    customers: { id: string; name: string; email: string }[]
    failWith: { status: number; body: unknown } | null
}

const mercuryState = () =>
    browser.electron.execute(
        () => (globalThis as unknown as { opentasklogTest: { mercury: { state: FakeMercury } } }).opentasklogTest.mercury.state,
    )

const failMercuryWith = (status: number, body: unknown) =>
    browser.electron.execute(
        (_electron, s, b) => {
            (globalThis as unknown as { opentasklogTest: { mercury: { state: FakeMercury } } }).opentasklogTest.mercury.state.failWith = {
                status: s,
                body: b,
            }
        },
        status,
        body,
    )

async function setField(testId: string, value: string, root?: ReturnType<typeof $>) {
    const element = root ? await root.$(`[data-testid="${testId}"]`) : await byTestId(testId)
    await browser.execute((input, v) => {
        const el = input as unknown as HTMLInputElement
        el.value = v
        el.dispatchEvent(new Event('input', { bubbles: true }))
        el.dispatchEvent(new Event('change', { bubbles: true }))
    }, element, value)
}

async function newInvoice(toName: string, toEmail: string) {
    await byTestId('nav-invoices').click()
    await byTestId('new-invoice').click()
    await byTestId('invoice-editor').waitForDisplayed()
    await setField('invoice-to-name', toName)
    await setField('invoice-to-email', toEmail)
    await byTestId('add-item').click()
    const item = $$('[data-testid="invoice-item"]')[0]
    await setField('item-description', 'Consulting', item)
    await setField('item-quantity', '2.5', item)
    await setField('item-rate', '150', item)
    await expect(byTestId('invoice-total')).toHaveText('$375.00')
}

async function saveApiKey(key: string) {
    await openSettings('invoicing')
    await byTestId('mercury-api-key').setValue(key)
    await browser.keys('Enter')
    await expect(byTestId('mercury-connected')).toHaveText(`Key ending in ${key.slice(-4)}`)
    await closeSettings()
}

async function openSendDialog() {
    await byTestId('invoice-send').click()
    await byTestId('send-mercury').click()
    await byTestId('send-mercury-dialog').waitForDisplayed()
    await waitForAnimations()
}

describe('Mercury', () => {
    beforeEach(resetApp)

    it('offers Mercury, lists the integrations coming soon and asks to set up Mercury first', async () => {
        await newInvoice('Acme Corp', 'billing@acme.test')
        await byTestId('invoice-send').click()
        await expect(byTestId('send-menu')).toBeDisplayed()
        await expect(byTestId('send-stripe')).not.toBeExisting()
        const menu = await byTestId('send-menu').$$('button').map((b) => b.getText())
        expect(menu).toEqual([
            'Mercury',
            'FreshBooks\nComing soon',
            'QuickBooks Online\nComing soon',
            'Xero\nComing soon',
            'Zoho Invoice\nComing soon',
            'Wave\nComing soon',
        ])
        await expect(byTestId('send-xero')).toBeDisabled()

        await byTestId('send-mercury').click()
        await byTestId('setup-required-dialog').waitForDisplayed()
        await waitForAnimations()
        await byTestId('setup-open-settings').click()
        await byTestId('settings-dialog').waitForDisplayed()
        await waitForAnimations()
        await expect(byTestId('settings-tab-invoicing')).toHaveElementClass('tab-active')
        await byTestId('mercury-api-key').setValue('secret-token:mercury_sandbox_abcd1234')
        await byTestId('mercury-sandbox').click()
        await expect(byTestId('mercury-connected')).toHaveText('Key ending in 1234')
        await closeSettings()

        await openSettings('invoicing')
        await expect(byTestId('mercury-connected')).toHaveText('Key ending in 1234')
        await expect(byTestId('mercury-sandbox')).toBeSelected()
        await byTestId('mercury-remove').click()
        await byTestId('mercury-remove-confirm').click()
        await expect(byTestId('mercury-connected')).not.toBeExisting()
    })

    it('saves the API key as soon as it is entered and tests it', async () => {
        await openSettings('invoicing')
        await expect(byTestId('mercury-test')).toBeDisabled()

        await byTestId('mercury-api-key').setValue('secret-token:mercury_sandbox_new1')
        await byTestId('mercury-sandbox').click()
        await byTestId('mercury-test').click()
        await expect(byTestId('mercury-test-result')).toHaveText('The key works. Found 2 accounts to get paid into.')
        let state = await mercuryState()
        expect(state.requests.at(-1)).toEqual(
            expect.objectContaining({
                method: 'GET',
                url: 'https://api-sandbox.mercury.com/api/v1/accounts',
                authorization: 'Bearer secret-token:mercury_sandbox_new1',
            }),
        )

        await expect(byTestId('mercury-connected')).toHaveText('Key ending in new1')
        await expect(byTestId('mercury-api-key')).toHaveValue('')
        await byTestId('mercury-api-key').addValue('x')
        await expect(byTestId('mercury-test-result')).not.toBeExisting()
        await byTestId('mercury-api-key').clearValue()
        await byTestId('mercury-sandbox').click()
        await expect(byTestId('mercury-sandbox')).not.toBeSelected()
        await closeSettings()

        await saveApiKey('secret-token:mercury_production_saved')
        await openSettings('invoicing')
        await failMercuryWith(401, { errors: { message: 'Unauthorized' } })
        await byTestId('mercury-test').click()
        await expect(byTestId('mercury-test-result')).toHaveText('Mercury rejected the API key. Check it in Settings.')
        state = await mercuryState()
        expect(state.requests.at(-1)!.authorization).toBe('Bearer secret-token:mercury_production_saved')
        expect(state.requests.at(-1)!.url).toBe('https://api.mercury.com/api/v1/accounts')
    })

    it('creates the invoice on Mercury', async () => {
        await saveApiKey('secret-token:mercury_production_wxyz9876')
        await newInvoice('Acme Corp', 'billing@acme.test')
        await openSendDialog()

        await expect(byTestId('send-total')).toHaveText('$375.00')
        await expect(byTestId('send-recipient')).toHaveText('To Acme Corp <billing@acme.test>')
        await expect(byTestId('send-account')).toBeEnabled()
        const options = await byTestId('send-account').$$('option').map((o) => o.getText())
        expect(options).toEqual(['Mercury Checking ••7890', 'Reserve ••3210'])
        await byTestId('send-account').selectByAttribute('value', 'acc-savings')
        await byTestId('send-email').click()
        await byTestId('send-confirm').click()

        await expect(byTestId('send-mercury-dialog')).not.toBeDisplayed()
        await expect(byTestId('invoice-sent')).toHaveText(expect.stringContaining('Sent to Mercury'))
        await expect(byTestId('invoice-sent')).toHaveAttribute('href', 'https://app.mercury.com/invoicing?id=mercury-INV-0001')

        const state = await mercuryState()
        expect(state.requests.every((r) => r.authorization === 'Bearer secret-token:mercury_production_wxyz9876')).toBe(true)
        expect(state.requests.every((r) => r.url.startsWith('https://api.mercury.com/api/v1/'))).toBe(true)
        expect(state.customers).toEqual([{ id: 'cus-1', name: 'Acme Corp', email: 'billing@acme.test' }])
        const invoice = state.requests.find((r) => r.method === 'POST' && r.url.endsWith('/ar/invoices'))!.body!
        expect(invoice).toEqual(
            expect.objectContaining({
                customerId: 'cus-1',
                destinationAccountId: 'acc-savings',
                invoiceNumber: 'INV-0001',
                lineItems: [{ name: 'Consulting', quantity: 2.5, unitPrice: 150 }],
                ccEmails: [],
                creditCardEnabled: false,
                achDebitEnabled: true,
                useRealAccountNumber: false,
                sendEmailOption: 'DontSend',
            }),
        )

        await newInvoice('Acme Corp', 'Billing@Acme.test')
        await openSendDialog()
        await expect(byTestId('send-account')).toHaveValue('acc-savings')
        await byTestId('send-confirm').click()
        await expect(byTestId('send-mercury-dialog')).not.toBeDisplayed()
        const after = await mercuryState()
        expect(after.customers.length).toBe(1)
        const second = after.requests.filter((r) => r.method === 'POST' && r.url.endsWith('/ar/invoices'))[1].body!
        expect(second).toEqual(expect.objectContaining({ customerId: 'cus-1', invoiceNumber: 'INV-0002', sendEmailOption: 'SendNow' }))

        await openSendDialog()
        await expect(byTestId('send-previous')).toBeDisplayed()
    })

    it('links to the invoice on Mercury sandbox', async () => {
        await openSettings('invoicing')
        await byTestId('mercury-api-key').setValue('secret-token:mercury_sandbox_abcd1234')
        await byTestId('mercury-sandbox').click()
        await expect(byTestId('mercury-connected')).toHaveText('Key ending in 1234')
        await closeSettings()
        await newInvoice('Acme Corp', 'billing@acme.test')
        await openSendDialog()
        await byTestId('send-confirm').click()

        await expect(byTestId('send-mercury-dialog')).not.toBeDisplayed()
        await expect(byTestId('invoice-sent')).toHaveAttribute('href', 'https://sandbox.mercury.com/invoicing?id=mercury-INV-0001')
        await expect(byTestId('invoice-sent')).toHaveAttribute('target', '_blank')

        const openExternal = await browser.electron.mock('shell', 'openExternal')
        await byTestId('invoice-sent').click()
        await browser.waitUntil(async () => (await openExternal.update()).mock.calls.length > 0)
        expect(openExternal.mock.calls).toEqual([['https://sandbox.mercury.com/invoicing?id=mercury-INV-0001']])
        expect((await browser.getWindowHandles()).length).toBe(1)
        await openExternal.mockRestore()
    })

    it('shows what is missing and errors from Mercury', async () => {
        await saveApiKey('secret-token:mercury_production_wxyz9876')
        await newInvoice('Acme Corp', '')
        await openSendDialog()
        await byTestId('send-confirm').click()
        await expect(byTestId('send-error')).toHaveText('Add the email of who the invoice is to')
        await byTestId('send-mercury-dialog').$('button=Cancel').click()
        await expect(byTestId('error')).not.toBeExisting()

        await setField('invoice-to-email', 'billing@acme.test')
        await openSendDialog()
        await failMercuryWith(400, { errors: { message: 'Invoice number already exists' } })
        await byTestId('send-confirm').click()
        await expect(byTestId('send-error')).toHaveText('Mercury returned an error (400): Invoice number already exists')
        await expect(byTestId('invoice-sent')).not.toBeExisting()
    })
})
