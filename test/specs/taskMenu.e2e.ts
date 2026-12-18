import { $, browser, expect } from '@wdio/globals'
import { addProject, addTask, byTestId, openTask, resetApp, setInput, taskRow } from '../pageobjects/app.ts'

function day(offset: number): string {
    const from = new Date()
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function nextMonday(): string {
    const now = new Date()
    return day(7 - ((now.getDay() + 6) % 7))
}

async function openMenu(title: string) {
    await taskRow(title).click({ button: 'right' })
    await expect(byTestId('task-menu')).toBeDisplayed()
}

async function dueDate(title: string) {
    await openTask(title)
    return byTestId('detail-due-date').getValue()
}

describe('Task context menu', () => {
    beforeEach(resetApp)

    it('changes the priority without opening the task', async () => {
        await addTask('Pay invoices')
        await openMenu('Pay invoices')
        await byTestId('task-menu-priority-3').click()
        await expect(byTestId('task-menu')).not.toBeExisting()
        await expect(byTestId('detail-title')).not.toBeExisting()
        await expect(taskRow('Pay invoices').$('[data-testid="task-priority"]')).toHaveAttribute('data-priority', '3')

        await openMenu('Pay invoices')
        await byTestId('task-menu-priority-0').click()
        await expect(taskRow('Pay invoices').$('[data-testid="task-priority"]')).not.toBeExisting()
    })

    it('sets and clears the due date', async () => {
        await addTask('Send report')
        await byTestId('nav-all').click()
        for (const [id, value] of [['today', day(0)], ['tomorrow', day(1)], ['2-days', day(2)], ['3-days', day(3)], ['next-week', nextMonday()]]) {
            await openMenu('Send report')
            await byTestId(`task-menu-date-${id}`).click()
            expect(await dueDate('Send report')).toBe(value)
            await browser.keys('Escape')
        }

        await openMenu('Send report')
        await byTestId('task-menu-date-clear').click()
        await expect(taskRow('Send report').$('[data-testid="task-date"]')).not.toBeExisting()
        await openMenu('Send report')
        await expect(byTestId('task-menu-date-clear')).not.toBeExisting()
    })

    it('drops a start date that would fall after the new due date', async () => {
        await addTask('Plan launch')
        await byTestId('nav-all').click()
        await openTask('Plan launch')
        await setInput('detail-due-date', day(5))
        await byTestId('detail-add-start-date').click()
        await setInput('detail-start-date', day(4))

        await openMenu('Plan launch')
        await byTestId('task-menu-date-tomorrow').click()
        await expect(byTestId('detail-due-date')).toHaveValue(day(1))
        await expect(byTestId('detail-start-date')).not.toBeExisting()
    })

    it('moves the task to another project', async () => {
        await addProject('Globex API')
        await addTask('Write proposal')
        await byTestId('nav-all').click()

        await openMenu('Write proposal')
        await byTestId('task-menu-project').moveTo()
        await expect(byTestId('task-menu-projects')).toBeDisplayed()
        await $('[data-testid="task-menu-project-option"]*=No project').click()
        await expect(taskRow('Write proposal').$('[data-testid="task-project"] button')).toHaveText('No project')

        await openMenu('Write proposal')
        await byTestId('task-menu-project').click()
        await $('[data-testid="task-menu-project-option"]*=Globex API').click()
        await expect(taskRow('Write proposal').$('[data-testid="task-project"] button')).toHaveText('Globex API')
    })

    it('asks before deleting the task', async () => {
        await addTask('Old task')
        await openMenu('Old task')
        await byTestId('task-menu-delete').click()
        await expect(byTestId('task-menu-delete')).toHaveText('Click again to delete')
        await expect(taskRow('Old task')).toBeExisting()
        await byTestId('task-menu-delete').click()
        await expect(taskRow('Old task')).not.toBeExisting()
    })

    it('closes on Escape and when clicking outside', async () => {
        await addTask('Idle task')
        await openMenu('Idle task')
        await browser.keys('Escape')
        await expect(byTestId('task-menu')).not.toBeExisting()

        await openMenu('Idle task')
        await byTestId('view-title').click()
        await expect(byTestId('task-menu')).not.toBeExisting()
        await expect(byTestId('detail-title')).not.toBeExisting()
    })
})
