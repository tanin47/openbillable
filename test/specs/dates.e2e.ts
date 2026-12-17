import { $, $$, browser, expect } from '@wdio/globals'
import { addTask, byTestId, openTask, resetApp, setInput, tab, taskRow } from '../pageobjects/app.ts'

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
        await expect(byTestId('detail-add-start-date')).not.toBeExisting()
        await expect(rowDate('Dated task')).not.toBeExisting()

        await setInput('detail-due-date', day(0))
        await expect(rowDate('Dated task')).toHaveText('Today')
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
        await expect(byTestId('detail-due-date')).toHaveValue(day(0))

        await setInput('detail-due-date', day(1))
        await expect(rowDate('Dated task')).toHaveText('Tomorrow')
    })

    it('sets the date with the Today and Tomorrow presets', async () => {
        await addTask('Preset task')
        await openTask('Preset task')

        await byTestId('detail-due-date-today').click()
        await expect(byTestId('detail-due-date')).toHaveValue(day(0))
        await expect(rowDate('Preset task')).toHaveText('Today')

        await byTestId('detail-due-date-tomorrow').click()
        await expect(byTestId('detail-due-date')).toHaveValue(day(1))
        await expect(rowDate('Preset task')).toHaveText('Tomorrow')

        await byTestId('detail-add-start-date').click()
        await expect(byTestId('detail-start-date-tomorrow')).toBeEnabled()
        await byTestId('detail-start-date-today').click()
        await expect(byTestId('detail-start-date')).toHaveValue(day(0))

        await byTestId('detail-due-date-today').click()
        await expect(byTestId('detail-due-date')).toHaveValue(day(0))
        await expect(byTestId('detail-start-date-tomorrow')).toBeDisabled()
    })

    it('adds a start date before the due date', async () => {
        await addTask('Range task')
        await openTask('Range task')
        await setInput('detail-due-date', day(3))

        await byTestId('detail-add-start-date').click()
        await expect(byTestId('detail-start-date-label')).toHaveText('Start')
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
        await expect(byTestId('detail-start-date')).toHaveAttribute('max', day(3))

        await setInput('detail-start-date', day(1))
        await expect(byTestId('detail-start-date')).toHaveValue(day(1))
        await expect(rowDate('Range task')).toHaveText(expect.stringContaining('–'))
        await expect(byTestId('detail-add-start-date')).not.toBeExisting()
    })

    it('cancels adding a start date', async () => {
        await addTask('Cancel start task')
        await openTask('Cancel start task')
        await setInput('detail-due-date', day(2))
        await byTestId('detail-add-start-date').click()
        await byTestId('detail-start-date-clear').click()
        await expect(byTestId('detail-start-date')).not.toBeExisting()
        await expect(byTestId('detail-due-date-label')).toHaveText('Due')
    })

    it('removing the start date goes back to a single date', async () => {
        await addTask('Remove start task')
        await openTask('Remove start task')
        await setInput('detail-due-date', day(5))
        await byTestId('detail-add-start-date').click()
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
        await byTestId('detail-add-start-date').click()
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

    it('sorts open tasks by due date with undated tasks last', async () => {
        await addTask('Undated older')
        await addTask('Due later')
        await addTask('Due sooner')
        await addTask('Undated newer')
        await openTask('Due later')
        await setInput('detail-due-date', day(5))
        await openTask('Due sooner')
        await setInput('detail-due-date', day(1))

        await browser.waitUntil(async () => {
            const titles = await $$('[data-testid="task-row"]').map((row) => row.getAttribute('data-task-title'))
            return titles.join('|') === 'Due sooner|Due later|Undated newer|Undated older'
        })
    })

    it('sorts open tasks by due date and then priority', async () => {
        await addTask('Same day low')
        await addTask('Same day high')
        await addTask('Same day none')
        await addTask('Undated high')
        await addTask('Undated none')
        await addTask('Earlier none')
        for (const title of ['Same day low', 'Same day high', 'Same day none']) {
            await openTask(title)
            await setInput('detail-due-date', day(3))
        }
        await openTask('Earlier none')
        await setInput('detail-due-date', day(1))
        for (const [title, priority] of [['Same day low', '1'], ['Same day high', '3'], ['Undated high', '3']]) {
            await openTask(title)
            await byTestId('detail-priority').selectByAttribute('value', priority)
        }

        await browser.waitUntil(async () => {
            const titles = await $$('[data-testid="task-row"]').map((row) => row.getAttribute('data-task-title'))
            return titles.join('|') === 'Earlier none|Same day high|Same day low|Same day none|Undated high|Undated none'
        })
        await expect(taskRow('Same day high').$('[data-testid="task-priority"]')).toHaveAttribute('data-priority', '3')
        await expect(taskRow('Same day none').$('[data-testid="task-priority"]')).not.toBeExisting()

        await browser.refresh()
        await openTask('Same day high')
        await expect(byTestId('detail-priority')).toHaveValue('3')
        await expect(byTestId('detail-priority').$('option[value="3"] i.text-error')).toExist()
        await expect(byTestId('detail-priority-icon')).toHaveAttribute('data-priority', '3')
        await openTask('Same day none')
        await expect(byTestId('detail-priority-icon')).not.toBeExisting()
    })

    it('keeps dates after reload', async () => {
        await addTask('Saved dates')
        await openTask('Saved dates')
        await setInput('detail-due-date', day(10))
        await byTestId('detail-add-start-date').click()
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
            const api = (globalThis as unknown as { opentasklogTest: { api: Api } }).opentasklogTest.api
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

describe('Date views', () => {
    beforeEach(resetApp)

    async function datedTask(title: string, due: string, start?: string) {
        await addTask(title)
        await openTask(title)
        await setInput('detail-due-date', due)
        if (start) {
            await byTestId('detail-add-start-date').click()
            await setInput('detail-start-date', start)
        }
        await expect(rowDate(title)).toBeDisplayed()
    }

    const openTitles = () =>
        browser.execute(() =>
            [...document.querySelectorAll('[data-testid="open-tasks"] [data-testid="task-row"]')].map((r) => r.getAttribute('data-task-title')),
        )

    it('shows tasks whose dates overlap today, tomorrow and the next 7 days, and overdue tasks today', async () => {
        await datedTask('Due today', day(0))
        await datedTask('Due tomorrow', day(1))
        await datedTask('Started earlier', day(0), day(-2))
        await datedTask('Later this week', day(10), day(3))
        await datedTask('Due in a week', day(7))
        await datedTask('Overdue', day(-1))
        await addTask('No date')

        await expect(byTestId('nav-today')).toHaveText(expect.stringContaining('3'))
        await expect(byTestId('nav-tomorrow')).toHaveText(expect.stringContaining('1'))
        await expect(byTestId('nav-next7')).toHaveText(expect.stringContaining('4'))

        await byTestId('nav-today').click()
        await expect(byTestId('view-title')).toHaveText('Today')
        await expect(tab('Today')).toHaveAttribute('data-active', 'true')
        expect((await openTitles()).sort()).toEqual(['Due today', 'Overdue', 'Started earlier'])

        await byTestId('nav-tomorrow').click()
        expect(await openTitles()).toEqual(['Due tomorrow'])

        await byTestId('nav-next7').click()
        expect((await openTitles()).sort()).toEqual(['Due today', 'Due tomorrow', 'Later this week', 'Started earlier'])

        await expect(tab('Today').$('[data-testid="tab-count"]')).toHaveText('3')
        await expect(tab('Tomorrow').$('[data-testid="tab-count"]')).toHaveText('1')
        await expect(tab('Next 7 days').$('[data-testid="tab-count"]')).toHaveText('4')

        await byTestId('nav-today').click()
        await taskRow('Overdue').$('[data-testid="task-done"]').click()
        await expect(taskRow('Overdue')).not.toBeExisting()
        expect((await openTitles()).sort()).toEqual(['Due today', 'Started earlier'])
        await expect(tab('Today').$('[data-testid="tab-count"]')).toHaveText('2')
    })

    it('sets dates and repeat from the task list', async () => {
        await addTask('Undated')
        await taskRow('Undated').moveTo()
        await taskRow('Undated').$('[data-testid="task-set-date"]').click()
        await expect(byTestId('schedule-popover')).toBeDisplayed()
        await expect(byTestId('task-detail')).not.toBeExisting()
        await setInput('schedule-due-date', day(3))
        await expect(rowDate('Undated')).toBeDisplayed()

        await byTestId('schedule-add-start-date').click()
        await setInput('schedule-start-date', day(1))
        await byTestId('schedule-repeat').selectByAttribute('value', 'weekly')
        await expect(taskRow('Undated').$('[data-testid="task-repeat"]')).toBeExisting()

        await byTestId('view-title').click()
        await expect(byTestId('schedule-popover')).not.toBeExisting()

        await rowDate('Undated').click()
        await expect(byTestId('schedule-start-date')).toHaveValue(day(1))
        await expect(byTestId('schedule-due-date')).toHaveValue(day(3))
        await expect(byTestId('schedule-repeat')).toHaveValue('weekly')
        await browser.keys('Escape')
        await expect(byTestId('schedule-popover')).not.toBeExisting()
    })

    it('adds a task due on the day of the view', async () => {
        await byTestId('nav-tomorrow').click()
        await addTask('Planned for tomorrow')
        await expect(rowDate('Planned for tomorrow')).toHaveText('Tomorrow')

        await byTestId('nav-today').click()
        await expect(taskRow('Planned for tomorrow')).not.toBeExisting()
        await addTask('Planned for today')
        await expect(rowDate('Planned for today')).toHaveText('Today')
    })

    it('shows the running indicator on Next 7 days only for tasks not in Today or Tomorrow', async () => {
        await byTestId('nav-tomorrow').click()
        await addTask('Tracked tomorrow')
        await taskRow('Tracked tomorrow').$('[data-testid="task-start"]').click()
        await expect(byTestId('nav-tomorrow')).toHaveAttribute('data-running', 'true')
        await expect(byTestId('nav-today')).toHaveAttribute('data-running', 'false')
        await expect(byTestId('nav-next7')).toHaveAttribute('data-running', 'false')

        await openTask('Tracked tomorrow')
        await setInput('detail-due-date', day(3))
        await expect(byTestId('nav-tomorrow')).toHaveAttribute('data-running', 'false')
        await expect(byTestId('nav-next7')).toHaveAttribute('data-running', 'true')
    })
})

describe('Repeating tasks', () => {
    beforeEach(resetApp)

    const openRow = (title: string) => $(`[data-testid="open-tasks"] [data-testid="task-row"][data-task-title="${title}"]`)
    const doneRow = (title: string) => $(`[data-testid="done-tasks"] [data-testid="task-row"][data-task-title="${title}"]`)

    it('creates the next occurrence when a repeating task is completed', async () => {
        await addTask('Weekly report')
        await openTask('Weekly report')
        await expect(byTestId('detail-repeat')).not.toBeExisting()
        await setInput('detail-due-date', day(3))
        await byTestId('detail-add-start-date').click()
        await setInput('detail-start-date', day(1))
        await byTestId('detail-repeat').selectByAttribute('value', 'weekly')
        await expect(rowDate('Weekly report').$('[data-testid="task-repeat"]')).toBeExisting()
        await setInput('detail-repeat-interval', '2')
        await byTestId('detail-priority').selectByAttribute('value', '2')
        await byTestId('add-subtask').click()
        await byTestId('subtask-input').setValue('Collect numbers')
        await browser.keys('Enter')
        await $('[data-testid="subtask"][data-text="Collect numbers"]').waitForExist()
        await browser.keys('Escape')
        await $('[data-testid="subtask-done"]').click()
        await expect(byTestId('subtasks-count')).toHaveText('1/1')

        await taskRow('Weekly report').$('[data-testid="task-done"]').click()
        await openRow('Weekly report').waitForDisplayed()
        await byTestId('toggle-done').click()
        await expect(doneRow('Weekly report')).toBeDisplayed()
        await expect(doneRow('Weekly report').$('[data-testid="task-repeat"]')).not.toBeExisting()

        await openRow('Weekly report').$('[data-testid="task-title"]').click()
        await expect(byTestId('detail-due-date')).toHaveValue(day(17))
        await expect(byTestId('detail-start-date')).toHaveValue(day(15))
        await expect(byTestId('detail-repeat')).toHaveValue('weekly')
        await expect(byTestId('detail-repeat-interval')).toHaveValue('2')
        await expect(byTestId('detail-priority')).toHaveValue('2')
        await expect(byTestId('subtasks-count')).toHaveText('0/1')
        await expect($('[data-testid="subtask-text"]')).toHaveValue('Collect numbers')
        await expect(byTestId('detail-total')).toHaveText('0:00:00')
    })

    it('computes the next due date in the API', async () => {
        const results = await browser.electron.execute(() => {
            type Task = { id: string; title: string; dueDate: string | null; doneAt: number | null; repeat: object | null }
            type Api = {
                getData(w: number): { tasks: Task[] }
                createTask(title: string, projectId: null): string
                updateTask(id: string, patch: object): void
            }
            const api = (globalThis as unknown as { opentasklogTest: { api: Api } }).opentasklogTest.api
            const open = (title: string) => api.getData(0).tasks.find((t) => t.title === title && !t.doneAt)!
            const series = (title: string, dueDate: string, repeat: object, count: number) => {
                const id = api.createTask(title, null)
                api.updateTask(id, { dueDate, repeat })
                const dues = [dueDate]
                for (let i = 0; i < count; i++) {
                    api.updateTask(open(title).id, { done: true })
                    dues.push(open(title).dueDate!)
                }
                return dues
            }
            const attempt = (fn: () => void) => {
                try {
                    fn()
                    return 'ok'
                } catch (e) {
                    return (e as Error).message
                }
            }

            const monthly = series('Monthly', '2026-01-31', { freq: 'monthly', interval: 1, from: 'due' }, 3)
            const weekdays = series('Weekdays', '2026-12-11', { freq: 'weekdays', interval: 1, from: 'due' }, 2)
            const yearly = series('Yearly', '2028-02-29', { freq: 'yearly', interval: 1, from: 'due' }, 1)
            const completion = series('Completion', '2020-01-01', { freq: 'daily', interval: 3, from: 'completion' }, 1)

            const toggled = api.createTask('Toggled', null)
            api.updateTask(toggled, { dueDate: '2026-05-01', repeat: { freq: 'daily', interval: 1, from: 'due' } })
            api.updateTask(toggled, { done: true })
            api.updateTask(toggled, { done: false })
            api.updateTask(toggled, { done: true })
            const toggledCount = api.getData(0).tasks.filter((t) => t.title === 'Toggled').length

            const undated = api.createTask('Undated', null)
            const cleared = api.createTask('Cleared', null)
            api.updateTask(cleared, { dueDate: '2026-05-01', repeat: { freq: 'daily', interval: 1, from: 'due' } })
            api.updateTask(cleared, { dueDate: null })

            return {
                monthly,
                weekdays,
                yearly,
                completion,
                toggledCount,
                errors: [
                    attempt(() => api.updateTask(undated, { repeat: { freq: 'daily', interval: 1, from: 'due' } })),
                    attempt(() => api.updateTask(cleared, { dueDate: '2026-05-01', repeat: { freq: 'hourly', interval: 1, from: 'due' } })),
                    attempt(() => api.updateTask(cleared, { dueDate: '2026-05-01', repeat: { freq: 'daily', interval: 0, from: 'due' } })),
                ],
                clearedRepeat: open('Cleared').repeat,
            }
        })
        expect(results.monthly).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'])
        expect(results.weekdays).toEqual(['2026-12-11', '2026-12-14', '2026-12-15'])
        expect(results.yearly).toEqual(['2028-02-29', '2029-02-28'])
        expect(results.completion).toEqual(['2020-01-01', day(3)])
        expect(results.toggledCount).toBe(2)
        expect(results.clearedRepeat).toBeNull()
        expect(results.errors).toEqual([
            'Set a due date before repeating the task',
            'Unknown repeat frequency',
            'Repeat interval must be a whole number from 1 to 999',
        ])
    })
})
