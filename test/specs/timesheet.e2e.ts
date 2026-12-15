import { $, $$, expect } from '@wdio/globals'
import { addProject, addTask, byTestId, openTask, resetApp, setInput, todayAt } from '../pageobjects/app.ts'

async function trackTime(title: string, startHour: number, endHour: number, endMinute = 0) {
    await openTask(title)
    await byTestId('add-entry').click()
    await setInput('entry-start', todayAt(startHour, 0))
    await setInput('entry-end', todayAt(endHour, endMinute))
    await byTestId('entry-save').click()
    await expect(byTestId('entry-row')).toBeExisting()
}

const row = (title: string) => $(`[data-testid="timesheet-row"][data-title="${title}"]`)

describe('Timesheet', () => {
    beforeEach(resetApp)

    it('lists tasks with tracked time and their total time spent', async () => {
        await addProject('Acme Website')
        await addTask('Homepage redesign')
        await addTask('Checkout bug')
        await addTask('Untracked')
        await trackTime('Homepage redesign', 9, 10, 30)
        await trackTime('Checkout bug', 11, 11, 15)

        await byTestId('nav-timesheet').click()
        await expect(byTestId('view-title')).toHaveText('Timesheet')
        expect(await $$('[data-testid="timesheet-row"]').map((r) => r.getAttribute('data-title'))).toEqual([
            'Homepage redesign',
            'Checkout bug',
        ])
        await expect(row('Homepage redesign').$('[data-testid="timesheet-time"]')).toHaveText('1h 30m 00s')
        await expect(row('Checkout bug').$('[data-testid="timesheet-time"]')).toHaveText('0h 15m 00s')
        await expect(byTestId('timesheet-total')).toHaveText('1h 45m 00s')

        await row('Checkout bug').$('[data-testid="timesheet-task"]').click()
        await expect(byTestId('detail-title')).toHaveValue('Checkout bug')
    })

    it('shows an empty timesheet when no time is tracked', async () => {
        await addTask('Untracked')
        await byTestId('nav-timesheet').click()
        await expect(byTestId('no-timesheet')).toBeDisplayed()
    })
})
