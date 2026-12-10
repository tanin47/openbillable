import { $, $$, browser } from '@wdio/globals'

export const byTestId = (id: string) => $(`[data-testid="${id}"]`)

export async function resetApp() {
    await browser.electron.execute(() => (globalThis as unknown as { openbillableTest: { reset: () => void } }).openbillableTest.reset())
    await browser.execute(() => localStorage.clear())
    await browser.refresh()
    await byTestId('nav-inbox').waitForDisplayed()
}

export async function addTask(title: string) {
    await byTestId('new-task').setValue(title)
    await browser.keys('Enter')
    await taskRow(title).waitForDisplayed()
}

export async function addProject(name: string, client = '', rate = '') {
    await byTestId('new-project').click()
    await byTestId('project-name').setValue(name)
    if (client) await byTestId('project-client').setValue(client)
    if (rate) await byTestId('project-rate').setValue(rate)
    await byTestId('project-save').click()
    await expect(byTestId('view-title')).toHaveText(name)
}

export const tab = (name: string) => $(`[data-testid="tab"][data-tab="${name}"]`)

export const tabNames = () =>
    browser.execute(() => [...document.querySelectorAll('[data-testid="tab"]')].map((t) => t.getAttribute('data-tab')))

export const taskRow = (title: string) => $(`[data-testid="task-row"][data-task-title="${title}"]`)

export const runningRows = () => $$('[data-testid="task-row"][data-running="true"]')

export async function openTask(title: string) {
    await taskRow(title).$('[data-testid="task-title"]').click()
    await expect(byTestId('detail-title')).toHaveValue(title)
}

export async function setInput(testId: string, value: string) {
    const el = await byTestId(testId)
    await browser.execute((input, v) => {
        (input as unknown as HTMLInputElement).value = v
        input.dispatchEvent(new Event('input', { bubbles: true }))
        input.dispatchEvent(new Event('change', { bubbles: true }))
    }, el, value)
}

export function todayAt(hours: number, minutes: number): string {
    const d = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hours)}:${pad(minutes)}`
}
