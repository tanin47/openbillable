import { browser, expect } from '@wdio/globals'
import { addProject, addTask, byTestId, deleteProjectInDialog, openTask, resetApp, tab, tabNames } from '../pageobjects/app.ts'

describe('Back and forward navigation', () => {
    beforeEach(resetApp)

    it('starts with both buttons disabled', async () => {
        await expect(byTestId('nav-back')).toBeDisabled()
        await expect(byTestId('nav-forward')).toBeDisabled()
    })

    it('goes back and forward between views', async () => {
        await addProject('Acme Website')
        await byTestId('nav-all').click()
        await expect(byTestId('view-title')).toHaveText('All tasks')

        await byTestId('nav-back').click()
        await expect(byTestId('view-title')).toHaveText('Acme Website')
        await byTestId('nav-back').click()
        await expect(byTestId('view-title')).toHaveText('Inbox')
        await expect(byTestId('nav-back')).toBeDisabled()

        await byTestId('nav-forward').click()
        await expect(byTestId('view-title')).toHaveText('Acme Website')
        await byTestId('nav-forward').click()
        await expect(byTestId('view-title')).toHaveText('All tasks')
        await expect(byTestId('nav-forward')).toBeDisabled()
    })

    it('drops forward history after navigating somewhere new', async () => {
        await addProject('Acme Website')
        await byTestId('nav-back').click()
        await expect(byTestId('view-title')).toHaveText('Inbox')
        await expect(byTestId('nav-forward')).toBeEnabled()

        await byTestId('nav-invoices').click()
        await expect(byTestId('nav-forward')).toBeDisabled()
        await byTestId('nav-back').click()
        await expect(byTestId('view-title')).toHaveText('Inbox')
    })

    it('restores the selected task of a view', async () => {
        await addTask('Inbox task')
        await openTask('Inbox task')
        await byTestId('nav-all').click()
        await expect(byTestId('task-detail')).not.toBeExisting()

        await byTestId('nav-back').click()
        await expect(byTestId('view-title')).toHaveText('Inbox')
        await expect(byTestId('detail-title')).toHaveValue('Inbox task')
    })

    it('reopens a closed tab', async () => {
        await addProject('Acme Website')
        await tab('Acme Website').$('[data-testid="tab-close"]').click()
        expect(await tabNames()).toEqual(['Inbox'])

        await byTestId('nav-back').click()
        await expect(byTestId('view-title')).toHaveText('Acme Website')
        expect(await tabNames()).toEqual(['Inbox', 'Acme Website'])
    })

    it('skips deleted projects', async () => {
        await addProject('Initech')
        await byTestId('nav-all').click()
        await byTestId('nav-project-Initech').click()
        await deleteProjectInDialog()
        await expect(byTestId('view-title')).toHaveText('All tasks')

        await byTestId('nav-back').click()
        await expect(byTestId('view-title')).toHaveText('Inbox')
        await expect(byTestId('nav-back')).toBeDisabled()
    })

    it('navigates with keyboard shortcuts', async () => {
        await addProject('Acme Website')
        const mac = await browser.execute(() => navigator.platform.startsWith('Mac'))
        await browser.keys(mac ? ['Meta', '['] : ['Alt', 'ArrowLeft'])
        await expect(byTestId('view-title')).toHaveText('Inbox')
        await browser.keys(mac ? ['Meta', ']'] : ['Alt', 'ArrowRight'])
        await expect(byTestId('view-title')).toHaveText('Acme Website')
    })
})
