import { $, $$, browser, expect } from '@wdio/globals'
import { addTask, byTestId, openTask, resetApp, taskRow } from '../pageobjects/app.ts'

const subtask = (title: string) => $(`[data-testid="subtask"][data-title="${title}"]`)
const subtaskTitles = () => $$('[data-testid="subtask-title"]').map((el) => el.getValue())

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

        const title = subtask('Buy domian').$('[data-testid="subtask-title"]')
        await title.click()
        await title.clearValue()
        await title.setValue('Buy domain')
        await browser.keys('Enter')
        await expect(subtask('Buy domain')).toBeExisting()

        const renamed = subtask('Buy domain').$('[data-testid="subtask-title"]')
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
