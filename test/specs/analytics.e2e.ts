import fs from 'node:fs'
import path from 'node:path'
import { browser, expect } from '@wdio/globals'
import { addProject, addTask, byTestId, closeSettings, openDialog, openSettings, resetApp, taskRow } from '../pageobjects/app.ts'

type TrackedEvent = { event: string; props?: Record<string, string | number | boolean> }
type TestHooks = {
    opentasklogTest: {
        events: TrackedEvent[]
        api: { getRunning(): { id: string; startedAt: number } | null; updateEntry(id: string, startedAt: number, endedAt: null): void }
        pdf: { path: string }
        backup: { folder: string }
    }
}

const events = () => browser.electron.execute(() => (globalThis as unknown as TestHooks).opentasklogTest.events)

const expectEvent = (event: string, props?: TrackedEvent['props']) =>
    browser.waitUntil(async () => (await events()).some((e) => e.event === event && JSON.stringify(e.props) === JSON.stringify(props)), {
        timeoutMsg: `${event} ${JSON.stringify(props)} was not tracked`,
    })

const backdateRunningTimer = (minutes: number) =>
    browser.electron.execute((_electron, m) => {
        const { api } = (globalThis as unknown as TestHooks).opentasklogTest
        const running = api.getRunning()!
        api.updateEntry(running.id, running.startedAt - m * 60000, null)
    }, minutes)

describe('Analytics', () => {
    beforeEach(resetApp)

    it('tracks projects, tasks and timers', async () => {
        await addProject('Acme Website', 'Acme Corp', '150')
        await expectEvent('project_created', { has_rate: true, has_client: true })

        await addTask('Fix checkout bug')
        await expectEvent('task_created', { has_project: true })

        await taskRow('Fix checkout bug').$('[data-testid="task-start"]').click()
        await expectEvent('timer_started')
        await backdateRunningTimer(30)
        await byTestId('stop-running').click()
        await expectEvent('timer_stopped', { minutes: 30, via: 'stopTimer' })

        await taskRow('Fix checkout bug').$('[data-testid="task-start"]').click()
        await expect(byTestId('running-task')).toHaveText('Fix checkout bug')
        await backdateRunningTimer(45)
        await taskRow('Fix checkout bug').$('[data-testid="task-done"]').click()
        await expectEvent('task_completed')
        await expectEvent('timer_stopped', { minutes: 45, via: 'updateTask' })

        await openDialog('edit-project', 'project-dialog')
        await byTestId('project-delete').click()
        await byTestId('project-delete-confirm').click()
        await expectEvent('project_deleted')

        expect((await events()).map((e) => e.event)).not.toContain('getData')
    })

    it('tracks invoices and their PDFs', async () => {
        const file = path.resolve('test/data/analytics-e2e.pdf')
        fs.mkdirSync(path.dirname(file), { recursive: true })
        await browser.electron.execute((_electron, f) => {
            (globalThis as unknown as TestHooks).opentasklogTest.pdf.path = f
        }, file)

        await byTestId('nav-invoices').click()
        await byTestId('new-invoice').click()
        await byTestId('invoice-editor').waitForDisplayed()
        await expectEvent('invoice_created')

        await byTestId('add-item').click()
        await expectEvent('invoice_item_added')

        await byTestId('invoice-pdf').click()
        await expectEvent('invoice_pdf_downloaded')
        fs.rmSync(file, { force: true })
    })

    it('tracks sending invoices to Mercury, and failures', async () => {
        await openSettings('invoicing')
        await byTestId('mercury-api-key').setValue('secret-token:mercury_production_wxyz9876')
        await browser.keys('Enter')
        await expect(byTestId('mercury-connected')).toHaveText('Key ending in 9876')
        await closeSettings()
        await expectEvent('integration_saved', { provider: 'mercury', sandbox: false })

        await byTestId('nav-invoices').click()
        await byTestId('new-invoice').click()
        await byTestId('invoice-editor').waitForDisplayed()
        await byTestId('invoice-send').click()
        await byTestId('send-mercury').click()
        await byTestId('send-mercury-dialog').waitForDisplayed()
        await byTestId('send-confirm').click()
        await expect(byTestId('send-error')).toBeDisplayed()
        await expectEvent('invoice_send_failed', { provider: 'mercury' })
        expect((await events()).map((e) => e.event)).not.toContain('invoice_sent')
    })

    it('tracks backups', async () => {
        const dir = path.resolve('test/data/backups', `analytics-${Date.now()}`)
        fs.mkdirSync(dir, { recursive: true })
        await browser.electron.execute((_electron, d) => {
            (globalThis as unknown as TestHooks).opentasklogTest.backup.folder = d
        }, dir)

        await openSettings('backup')
        await byTestId('backup-choose').click()
        await expectEvent('backup_folder_chosen')
        await byTestId('backup-now').click()
        await expectEvent('backup_written', { trigger: 'manual' })
        fs.rmSync(dir, { recursive: true, force: true })
    })
})
