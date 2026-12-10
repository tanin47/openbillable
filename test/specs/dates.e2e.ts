import { browser, expect } from '@wdio/globals'
import { addTask, byTestId, openTask, resetApp, setInput, taskRow } from '../pageobjects/app.ts'

function day(offset: number): string {
    const d = new Date()
    d.setDate(d.getDate() + offset)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const rowDate = (title: string) => taskRow(title).$('[data-testid="task-date"]')

describe('Task dates', () => {
    beforeEach(resetApp)

    it('sets a single date', async () => {
        await addTask('Dated task')
        await openTask('Dated task')
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
        await expect(byTestId('add-start-date')).not.toBeExisting()
        await expect(rowDate('Dated task')).not.toBeExisting()

        await setInput('detail-due-date', day(0))
        await expect(rowDate('Dated task')).toHaveText('Today')
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
        await expect(byTestId('detail-due-date')).toHaveValue(day(0))

        await setInput('detail-due-date', day(1))
        await expect(rowDate('Dated task')).toHaveText('Tomorrow')
    })

    it('adds a start date before the due date', async () => {
        await addTask('Range task')
        await openTask('Range task')
        await setInput('detail-due-date', day(3))

        await byTestId('add-start-date').click()
        await expect(byTestId('detail-start-date-label')).toHaveText('Start')
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
        await expect(byTestId('detail-start-date')).toHaveAttribute('max', day(3))

        await setInput('detail-start-date', day(1))
        await expect(byTestId('detail-start-date')).toHaveValue(day(1))
        await expect(rowDate('Range task')).toHaveText(expect.stringContaining('–'))
        await expect(byTestId('add-start-date')).not.toBeExisting()
    })

    it('cancels adding a start date', async () => {
        await addTask('Cancel start task')
        await openTask('Cancel start task')
        await setInput('detail-due-date', day(2))
        await byTestId('add-start-date').click()
        await byTestId('detail-start-date-clear').click()
        await expect(byTestId('detail-start-date')).not.toBeExisting()
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
    })

    it('removing the start date goes back to a single date', async () => {
        await addTask('Remove start task')
        await openTask('Remove start task')
        await setInput('detail-due-date', day(5))
        await byTestId('add-start-date').click()
        await setInput('detail-start-date', day(2))
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')

        await byTestId('detail-start-date-clear').click()
        await expect(byTestId('detail-start-date')).not.toBeExisting()
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
        await expect(byTestId('detail-due-date')).toHaveValue(day(5))
    })

    it('removing the due date keeps the start date as the single date', async () => {
        await addTask('Promote task')
        await openTask('Promote task')
        await setInput('detail-due-date', day(5))
        await byTestId('add-start-date').click()
        await setInput('detail-start-date', day(2))

        await byTestId('detail-due-date-clear').click()
        await expect(byTestId('detail-start-date')).not.toBeExisting()
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
        await expect(byTestId('detail-due-date')).toHaveValue(day(2))

        await byTestId('detail-due-date-clear').click()
        await expect(byTestId('detail-due-date')).toHaveValue('')
        await expect(rowDate('Promote task')).not.toBeExisting()
    })

    it('marks overdue tasks until they are done', async () => {
        await addTask('Late task')
        await openTask('Late task')
        await setInput('detail-due-date', day(-1))
        await expect(rowDate('Late task')).toHaveText('Yesterday')
        await expect(rowDate('Late task')).toHaveAttribute('data-overdue', 'true')

        await taskRow('Late task').$('[data-testid="task-done"]').click()
        await byTestId('toggle-done').click()
        await expect(rowDate('Late task')).toHaveAttribute('data-overdue', 'false')
    })

    it('keeps dates after reload', async () => {
        await addTask('Saved dates')
        await openTask('Saved dates')
        await setInput('detail-due-date', day(10))
        await byTestId('add-start-date').click()
        await setInput('detail-start-date', day(8))
        await browser.refresh()
        await openTask('Saved dates')
        await expect(byTestId('detail-start-date')).toHaveValue(day(8))
        await expect(byTestId('detail-due-date')).toHaveValue(day(10))
    })

    it('rejects invalid dates in the API', async () => {
        await addTask('Invalid dates')
        const errors = await browser.electron.execute((_electron, start, due) => {
            type Api = { getData(w: number): { tasks: { id: string }[] }; updateTask(id: string, patch: object): void }
            const api = (globalThis as unknown as { openbillableTest: { api: Api } }).openbillableTest.api
            const id = api.getData(0).tasks[0].id
            const attempt = (patch: object) => {
                try {
                    api.updateTask(id, patch)
                    return 'ok'
                } catch (e) {
                    return (e as Error).message
                }
            }
            return [
                attempt({ startDate: start }),
                attempt({ dueDate: '2026-02-30' }),
                attempt({ dueDate: start }),
                attempt({ startDate: due }),
            ]
        }, day(5), day(9))
        expect(errors).toEqual([
            'Set a due date before the start date',
            'Due date must be a valid date',
            'ok',
            "Start date can't be after the due date",
        ])
    })
})
