import { browser, expect } from '@wdio/globals'

describe('App', () => {
    it('shows the welcome page', async () => {
        await browser.pause(3000)
        await expect(browser).toHaveTitle('Hello from Electron renderer!')
        await expect($('h1')).toHaveText('Hello from Electron renderer!')
    })

    it('reports the app name from the main process', async () => {
        const name = await browser.electron.execute((electron) => electron.app.getName())
        expect(name).toBe('openbillable')
    })
})
