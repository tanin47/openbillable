import { $, $$, browser, expect } from '@wdio/globals'
import { addTask, byTestId, openTask, resetApp, setInput, taskRow } from '../pageobjects/app.ts'

const blocker = (text: string) => $(`[data-testid="blocker"][data-text="${text}"]`)
const subtask = (title: string) => $(`[data-testid="subtask"][data-text="${title}"]`)
const subtaskTitles = () => $$('[data-testid="subtask-text"]').map((el) => el.getValue())

describe('Subtasks', () => {
    beforeEach(resetApp)

    it('adds several subtasks in a row and shows progress', async () => {
        await addTask('Launch site')
        await openTask('Launch site')
        await expect(taskRow('Launch site').$('[data-testid="task-subtasks"]')).not.toBeExisting()

        await byTestId('add-subtask').click()
        await byTestId('subtask-input').setValue('Buy domain')
        await browser.keys('Enter')
        await subtask('Buy domain').waitForExist()
        await byTestId('subtask-input').setValue('Set up DNS')
        await browser.keys('Enter')
        await subtask('Set up DNS').waitForExist()
        await browser.keys('Escape')
        await expect(byTestId('subtask-input')).not.toBeExisting()

        expect(await subtaskTitles()).toEqual(['Buy domain', 'Set up DNS'])
        await expect(byTestId('subtasks-count')).toHaveText('0/2')
        await expect(taskRow('Launch site').$('[data-testid="task-subtasks"]')).toHaveText('0/2')

        await subtask('Buy domain').$('[data-testid="subtask-done"]').click()
        await expect(byTestId('subtasks-count')).toHaveText('1/2')
        await expect(taskRow('Launch site').$('[data-testid="task-subtasks"]')).toHaveText('1/2')
        await expect(subtask('Buy domain').$('[data-testid="subtask-done"]')).toBeSelected()
    })

    it('renames and deletes a subtask', async () => {
        await addTask('Launch site')
        await openTask('Launch site')
        await byTestId('add-subtask').click()
        await byTestId('subtask-input').setValue('Buy domian')
        await browser.keys('Enter')
        await subtask('Buy domian').waitForExist()
        await browser.keys('Escape')

        const title = subtask('Buy domian').$('[data-testid="subtask-text"]')
        await title.click()
        await title.clearValue()
        await title.setValue('Buy domain')
        await browser.keys('Enter')
        await expect(subtask('Buy domain')).toBeExisting()

        const renamed = subtask('Buy domain').$('[data-testid="subtask-text"]')
        await renamed.click()
        await renamed.clearValue()
        await browser.keys('Enter')
        await expect(renamed).toHaveValue('Buy domain')

        await subtask('Buy domain').moveTo()
        await subtask('Buy domain').$('[data-testid="subtask-delete"]').click()
        await expect(subtask('Buy domain')).not.toBeExisting()
        await expect(taskRow('Launch site').$('[data-testid="task-subtasks"]')).not.toBeExisting()
    })

    it('does not add an empty subtask', async () => {
        await addTask('Launch site')
        await openTask('Launch site')
        await byTestId('add-subtask').click()
        await byTestId('subtask-input').setValue('   ')
        await browser.keys('Enter')
        await expect(byTestId('subtask-input')).not.toBeExisting()
        await expect($$('[data-testid="subtask"]')).toBeElementsArrayOfSize(0)
    })
})

describe('Blockers', () => {
    beforeEach(resetApp)

    const addBlockers = async (...notes: string[]) => {
        await byTestId('add-blocker').click()
        for (const note of notes) {
            await byTestId('blocker-input').setValue(note)
            await browser.keys('Enter')
            await blocker(note).waitForExist()
        }
        await browser.keys('Escape')
    }

    it('marks a task blocked until every blocker is checked off', async () => {
        await addTask('Ship release')
        await openTask('Ship release')
        await expect(taskRow('Ship release').$('[data-testid="task-blocked"]')).not.toBeExisting()

        await addBlockers('Waiting on legal review', 'Need API keys from Acme')
        await expect(byTestId('blockers-count')).toHaveText('2')
        const badge = taskRow('Ship release').$('[data-testid="task-blocked"]')
        await expect(badge).toHaveText('Blocked · 2')
        await expect(badge).toHaveAttribute('title', 'Waiting on legal review\nNeed API keys from Acme')

        await blocker('Waiting on legal review').$('[data-testid="blocker-done"]').click()
        await expect(byTestId('blockers-count')).toHaveText('1')
        await expect(badge).toHaveText('Blocked')
        await expect(badge).toHaveAttribute('title', 'Need API keys from Acme')

        await blocker('Need API keys from Acme').$('[data-testid="blocker-done"]').click()
        await expect(byTestId('blockers-count')).toHaveText('0')
        await expect(taskRow('Ship release').$('[data-testid="task-blocked"]')).not.toBeExisting()

        await blocker('Need API keys from Acme').$('[data-testid="blocker-done"]').click()
        await expect(taskRow('Ship release').$('[data-testid="task-blocked"]')).toHaveText('Blocked')
    })

    it('edits and deletes a blocker, and keeps blockers apart from subtasks', async () => {
        await addTask('Ship release')
        await openTask('Ship release')
        await addBlockers('Waiting on legl')
        await byTestId('add-subtask').click()
        await byTestId('subtask-input').setValue('Write changelog')
        await browser.keys('Enter')
        await subtask('Write changelog').waitForExist()
        await browser.keys('Escape')
        await expect($$('[data-testid="blocker"]')).toBeElementsArrayOfSize(1)
        await expect($$('[data-testid="subtask"]')).toBeElementsArrayOfSize(1)

        const text = blocker('Waiting on legl').$('[data-testid="blocker-text"]')
        await text.click()
        await text.clearValue()
        await text.setValue('Waiting on legal')
        await browser.keys('Enter')
        await expect(blocker('Waiting on legal')).toBeExisting()

        await blocker('Waiting on legal').moveTo()
        await blocker('Waiting on legal').$('[data-testid="blocker-delete"]').click()
        await expect($$('[data-testid="blocker"]')).toBeElementsArrayOfSize(0)
        await expect(taskRow('Ship release').$('[data-testid="task-blocked"]')).not.toBeExisting()
        await expect(subtask('Write changelog')).toBeExisting()
    })

    it('hides the badge on completed tasks and does not copy blockers to the next occurrence', async () => {
        await addTask('Weekly sync')
        await openTask('Weekly sync')
        const d = new Date()
        await setInput('detail-due-date', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
        await byTestId('detail-repeat').selectByAttribute('value', 'weekly')
        await addBlockers('Room not booked')

        await byTestId('detail-done').click()
        await byTestId('toggle-done').click()
        const done = $('[data-testid="done-tasks"] [data-testid="task-row"][data-task-title="Weekly sync"]')
        await expect(done).toBeDisplayed()
        await expect(done.$('[data-testid="task-blocked"]')).not.toBeExisting()

        const next = $('[data-testid="open-tasks"] [data-testid="task-row"][data-task-title="Weekly sync"]')
        await expect(next.$('[data-testid="task-blocked"]')).not.toBeExisting()
        await next.$('[data-testid="task-title"]').click()
        await expect($$('[data-testid="blocker"]')).toBeElementsArrayOfSize(0)
    })
})
