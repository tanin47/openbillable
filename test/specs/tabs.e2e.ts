import { browser, expect } from '@wdio/globals'
import { addProject, addTask, byTestId, deleteProjectInDialog, openTask, resetApp, tab, tabNames, taskRow } from '../pageobjects/app.ts'

describe('Tabs', () => {
    beforeEach(resetApp)

    it('starts with the Inbox tab', async () => {
        expect(await tabNames()).toEqual(['Inbox'])
        await expect(tab('Inbox')).toHaveAttribute('data-active', 'true')
    })

    it('opens a project as a tab and reuses an open tab', async () => {
        await addProject('Acme Website')
        await addProject('Globex API')
        expect(await tabNames()).toEqual(['Inbox', 'Acme Website', 'Globex API'])
        await expect(tab('Globex API')).toHaveAttribute('data-active', 'true')

        await byTestId('nav-project-Acme Website').click()
        expect(await tabNames()).toEqual(['Inbox', 'Acme Website', 'Globex API'])
        await expect(tab('Acme Website')).toHaveAttribute('data-active', 'true')
        await expect(byTestId('view-title')).toHaveText('Acme Website')
    })

    it('switches views by clicking a tab', async () => {
        await addProject('Acme Website')
        await addTask('Acme task')
        await tab('Inbox').click()
        await expect(byTestId('view-title')).toHaveText('Inbox')
        await expect(taskRow('Acme task')).not.toBeExisting()

        await tab('Acme Website').click()
        await expect(taskRow('Acme task')).toBeDisplayed()
    })

    it('closes tabs', async () => {
        await addProject('Acme Website')
        await byTestId('nav-all').click()
        expect(await tabNames()).toEqual(['Inbox', 'Acme Website', 'All tasks'])

        await tab('All tasks').$('[data-testid="tab-close"]').click()
        expect(await tabNames()).toEqual(['Inbox', 'Acme Website'])
        await expect(tab('Acme Website')).toHaveAttribute('data-active', 'true')

        await tab('Inbox').click({ button: 'middle' })
        expect(await tabNames()).toEqual(['Acme Website'])
        await expect(byTestId('view-title')).toHaveText('Acme Website')

        await tab('Acme Website').$('[data-testid="tab-close"]').click()
        expect(await tabNames()).toEqual([])
        await expect(byTestId('no-tabs')).toBeDisplayed()

        await byTestId('nav-inbox').click()
        expect(await tabNames()).toEqual(['Inbox'])
    })

    it('closes other tabs and all tabs from the context menu', async () => {
        await addProject('Acme Website')
        await byTestId('nav-all').click()
        expect(await tabNames()).toEqual(['Inbox', 'Acme Website', 'All tasks'])

        await tab('Acme Website').click({ button: 'right' })
        await byTestId('tab-menu-close-others').click()
        expect(await tabNames()).toEqual(['Acme Website'])
        await expect(tab('Acme Website')).toHaveAttribute('data-active', 'true')
        await expect(byTestId('tab-menu')).not.toBeExisting()

        await byTestId('nav-inbox').click()
        await tab('Inbox').click({ button: 'right' })
        await byTestId('tab-menu-close-all').click()
        expect(await tabNames()).toEqual([])
        await expect(byTestId('no-tabs')).toBeDisplayed()
    })

    it('does not truncate tab names and scrolls when tabs overflow', async () => {
        const name = 'A very long project name that would have been truncated before'
        await addProject(name)
        for (let i = 1; i <= 8; i++) await addProject(`Overflow project ${i}`)
        const label = tab(name).$('span.flex-1')
        expect(await label.getProperty('scrollWidth')).toBeLessThanOrEqual(await label.getProperty('clientWidth') as number)
        const tabs = byTestId('tabs')
        expect(await tabs.getProperty('scrollWidth')).toBeGreaterThan(await tabs.getProperty('clientWidth') as number)
        await tab('Inbox').scrollIntoView()
        await tab('Inbox').click()
        await expect(tab('Inbox')).toHaveAttribute('data-active', 'true')
    })

    it('closes the tab of a deleted project', async () => {
        await addProject('Initech')
        await deleteProjectInDialog()
        await expect(tab('Initech')).not.toBeExisting()
        expect(await tabNames()).toEqual(['Inbox'])
        await expect(byTestId('view-title')).toHaveText('Inbox')
    })

    it('restores open tabs after reload', async () => {
        await addProject('Acme Website')
        await tab('Inbox').click()
        await browser.refresh()
        await expect(tab('Acme Website')).toBeDisplayed()
        expect(await tabNames()).toEqual(['Inbox', 'Acme Website'])
        await expect(tab('Inbox')).toHaveAttribute('data-active', 'true')
    })
})

describe('Running timer highlight', () => {
    beforeEach(resetApp)

    it('highlights the project with the running timer in the sidebar and its tab', async () => {
        await addProject('Globex API')
        await addProject('Acme Website')
        await addTask('Acme task')

        await expect(byTestId('nav-project-Acme Website')).toHaveAttribute('data-running', 'false')
        await taskRow('Acme task').$('[data-testid="task-start"]').click()

        await expect(byTestId('nav-project-Acme Website')).toHaveAttribute('data-running', 'true')
        await expect(byTestId('nav-project-Acme Website').$('[data-testid="running-indicator"]')).toBeDisplayed()
        await expect(tab('Acme Website')).toHaveAttribute('data-running', 'true')
        await expect(tab('Acme Website').$('[data-testid="running-indicator"]')).toBeExisting()

        await expect(byTestId('nav-project-Globex API')).toHaveAttribute('data-running', 'false')
        await expect(tab('Globex API')).toHaveAttribute('data-running', 'false')
        await expect(byTestId('nav-inbox')).toHaveAttribute('data-running', 'false')
        await expect(tab('Inbox')).toHaveAttribute('data-running', 'false')

        await byTestId('stop-running').click()
        await expect(byTestId('nav-project-Acme Website')).toHaveAttribute('data-running', 'false')
        await expect(tab('Acme Website')).toHaveAttribute('data-running', 'false')
    })

    it('moves the highlight when the running task changes project', async () => {
        await addProject('Acme Website')
        await addTask('Moving task')
        await taskRow('Moving task').$('[data-testid="task-start"]').click()
        await expect(tab('Acme Website')).toHaveAttribute('data-running', 'true')

        await openTask('Moving task')
        await byTestId('detail-project').selectByVisibleText('No project')
        await expect(tab('Acme Website')).toHaveAttribute('data-running', 'false')
        await expect(byTestId('nav-inbox')).toHaveAttribute('data-running', 'true')
        await expect(tab('Inbox')).toHaveAttribute('data-running', 'true')
    })
})
