import { browser, expect } from '@wdio/globals'
import { byTestId, resetApp } from '../pageobjects/app.ts'

describe('App', () => {
    beforeEach(resetApp)

    it('opens on an empty Inbox', async () => {
        await expect(browser).toHaveTitle('OpenBillable')
        await expect(byTestId('view-title')).toHaveText('Inbox')
        await expect(byTestId('open-tasks')).toHaveText('No open tasks')
        await expect(byTestId('no-timer')).toBeDisplayed()
    })

    it('reports the app name from the main process', async () => {
        const name = await browser.electron.execute((electron) => electron.app.getName())
        expect(name).toBe('openbillable')
    })
})
