import { browser, expect } from '@wdio/globals'
import { addTask, byTestId, openSettings, resetApp, taskRow, waitForAnimations } from '../pageobjects/app.ts'

const MINUTE = 60 * 1000

interface TestHooks {
    api: {
        getRunning(): { id: string; taskId: string; startedAt: number } | null
        updateEntry(id: string, startedAt: number, endedAt: number | null): void
        listEntries(taskId: string): { startedAt: number; endedAt: number | null }[]
        getData(weekStart: number): { tasks: { id: string; title: string }[] }
    }
    monitor: {
        tick(now?: number): void
        checkIdle(idleSeconds: number, now?: number): void
        markAway(since: number, reason: string): void
        markBack(at?: number): void
    }
    notifications: { title: string; body: string }[]
}

async function startTimer(title: string, minutesAgo: number) {
    await addTask(title)
    await taskRow(title).$('[data-testid="task-start"]').click()
    await expect(byTestId('running-task')).toHaveText(title)
    await browser.electron.execute((_electron, ms) => {
        const t = (globalThis as unknown as { opentasklogTest: TestHooks }).opentasklogTest
        const running = t.api.getRunning()!
        t.api.updateEntry(running.id, Date.now() - ms, null)
        t.monitor.tick()
    }, minutesAgo * MINUTE)
    await browser.refresh()
    await expect(byTestId('running-task')).toHaveText(title)
}

const simulateAway = (reason: string, awayMinutes: number) =>
    browser.electron.execute((_electron, r, ms) => {
        const t = (globalThis as unknown as { opentasklogTest: TestHooks }).opentasklogTest
        t.monitor.markAway(Date.now() - ms, r)
        t.monitor.markBack(Date.now())
    }, reason, awayMinutes * MINUTE)

const entriesOf = (title: string) =>
    browser.electron.execute((_electron, name) => {
        const t = (globalThis as unknown as { opentasklogTest: TestHooks }).opentasklogTest
        const task = t.api.getData(0).tasks.find((x) => x.title === name)!
        return t.api.listEntries(task.id).map((e) => ({
            minutes: Math.round(((e.endedAt ?? Date.now()) - e.startedAt) / 60000),
            running: e.endedAt === null,
        }))
    }, title)

const notifications = () =>
    browser.electron.execute(() => (globalThis as unknown as { opentasklogTest: TestHooks }).opentasklogTest.notifications.map((n) => n.title))

describe('Away detection', () => {
    beforeEach(resetApp)

    it('discards time while the screen was locked and keeps the timer running', async () => {
        await startTimer('Locked task', 60)
        await simulateAway('locked', 30)

        await expect(byTestId('away-dialog')).toBeDisplayed()
        await expect(byTestId('away-duration')).toHaveText('30m')
        await expect(byTestId('away-task')).toHaveText('Locked task')
        await expect(byTestId('away-dialog')).toHaveText(expect.stringContaining('screen was locked'))

        await waitForAnimations()
        await byTestId('away-discard').click()
        await expect(byTestId('away-dialog')).not.toBeDisplayed()
        await expect(byTestId('running-task')).toHaveText('Locked task')
        expect(await entriesOf('Locked task')).toEqual([
            { minutes: 0, running: true },
            { minutes: 30, running: false },
        ])
    })

    it('stops the timer when the Mac went to sleep', async () => {
        await startTimer('Sleep task', 50)
        await simulateAway('asleep', 20)

        await expect(byTestId('away-dialog')).toHaveText(expect.stringContaining('Mac was asleep'))
        await waitForAnimations()
        await byTestId('away-stop').click()
        await expect(byTestId('no-timer')).toBeDisplayed()
        expect(await entriesOf('Sleep task')).toEqual([{ minutes: 30, running: false }])
    })

    it('keeps the time when the user was working', async () => {
        await startTimer('Keep task', 40)
        await simulateAway('locked', 15)
        await waitForAnimations()
        await byTestId('away-keep').click()
        await expect(byTestId('away-dialog')).not.toBeDisplayed()
        expect(await entriesOf('Keep task')).toEqual([{ minutes: 40, running: true }])
    })

    it('detects idle time from the system idle clock', async () => {
        await startTimer('Idle task', 60)
        await browser.electron.execute(() => {
            const t = (globalThis as unknown as { opentasklogTest: TestHooks }).opentasklogTest
            t.monitor.checkIdle(5 * 60)
            t.monitor.checkIdle(12 * 60)
            t.monitor.checkIdle(0)
        })
        await expect(byTestId('away-duration')).toHaveText('12m')
        await expect(byTestId('away-dialog')).toHaveText(expect.stringContaining('No activity'))
    })

    it('ignores short breaks', async () => {
        await startTimer('Short break task', 60)
        await simulateAway('locked', 5)
        await browser.pause(500)
        await expect(byTestId('away-dialog')).not.toBeDisplayed()
    })

    it('counts away time only from when the timer started', async () => {
        await startTimer('Late start task', 20)
        await simulateAway('asleep', 60)
        await expect(byTestId('away-duration')).toHaveText('20m')
    })

    it('ignores away time when no timer is running', async () => {
        await addTask('Idle no timer')
        await simulateAway('locked', 60)
        await browser.pause(500)
        await expect(byTestId('away-dialog')).not.toBeDisplayed()
    })

    it('shows a pending prompt again after reload', async () => {
        await startTimer('Reload task', 60)
        await simulateAway('locked', 30)
        await expect(byTestId('away-dialog')).toBeDisplayed()
        await browser.refresh()
        await expect(byTestId('away-dialog')).toBeDisplayed()
        await expect(byTestId('away-task')).toHaveText('Reload task')
    })
})

describe('Long-running reminder', () => {
    beforeEach(resetApp)

    it('notifies every 4 hours of running time', async () => {
        await startTimer('Marathon task', 3 * 60 + 50)
        expect(await notifications()).toEqual([])

        await browser.electron.execute((_electron, ms) => {
            const t = (globalThis as unknown as { opentasklogTest: TestHooks }).opentasklogTest
            t.monitor.tick(Date.now() + ms)
            t.monitor.tick(Date.now() + ms)
        }, 15 * MINUTE)
        expect(await notifications()).toEqual(['Timer still running'])

        await browser.electron.execute((_electron, ms) => {
            const t = (globalThis as unknown as { opentasklogTest: TestHooks }).opentasklogTest
            t.monitor.tick(Date.now() + ms)
        }, 4 * 60 * MINUTE + 15 * MINUTE)
        expect(await notifications()).toEqual(['Timer still running', 'Timer still running'])
    })
})

describe('Dock badge', () => {
    beforeEach(resetApp)

    it('shows the elapsed time while a timer runs', async () => {
        if (process.platform !== 'darwin') return pending('The Dock only exists on macOS')
        const badge = () => browser.electron.execute((electron) => electron.app.dock?.getBadge() ?? '')

        expect(await badge()).toBe('')
        await startTimer('Badge task', 90)
        expect(await badge()).toMatch(/^1:30:0\d$/)

        const later = await browser.electron.execute(() => {
            const t = (globalThis as unknown as { opentasklogTest: { monitor: { updateBadge(now: number): void } } }).opentasklogTest
            t.monitor.updateBadge(Date.now() + 75 * 1000)
            return true
        })
        expect(later).toBe(true)
        expect(await badge()).toMatch(/^1:31:1\d$/)

        await byTestId('stop-running').click()
        await expect(byTestId('no-timer')).toBeDisplayed()
        expect(await badge()).toBe('')
    })
})


type Permission = { authorization: string; badge: string; alert: string }

type NotificationHooks = {
    opentasklogTest: {
        notificationCenter: { permission: Permission; requests: number; settingsOpened: number }
        nativeNotificationSettings(): Promise<Permission> | null
    }
}

const setPermission = (authorization: string, badge: string) =>
    browser.electron.execute((_electron, a, b) => {
        ;(globalThis as unknown as NotificationHooks).opentasklogTest.notificationCenter.permission = { authorization: a, badge: b, alert: b }
    }, authorization, badge)

const notificationCenter = () =>
    browser.electron.execute(() => {
        const { requests, settingsOpened, permission } = (globalThis as unknown as NotificationHooks).opentasklogTest.notificationCenter
        return { requests, settingsOpened, permission }
    })

const dockBadge = () => browser.electron.execute((electron) => electron.app.dock?.getBadge() ?? '')

async function startTimerOn(title: string) {
    await addTask(title)
    await taskRow(title).$('[data-testid="task-start"]').click()
    await expect(byTestId('running-task')).toHaveText(title)
}

async function expectNoPrompt() {
    await browser.pause(300)
    await expect(byTestId('notifications-dialog')).not.toBeDisplayed()
}

describe('Notification permission', () => {
    beforeEach(async function () {
        if (process.platform !== 'darwin') pending('The Dock only exists on macOS')
        await resetApp()
    })

    it('explains how to turn notifications on when macOS has not asked yet', async () => {
        await setPermission('notDetermined', 'notSupported')

        await startTimerOn('First timer')
        await expect(byTestId('notifications-dialog')).toBeDisplayed()
        await expect(byTestId('notifications-instructions')).toHaveText(expect.stringContaining('turn on Allow notifications and Badge application icon'))

        await byTestId('notifications-open-settings').click()
        await expect(byTestId('notifications-dialog')).not.toBeDisplayed()
        await browser.waitUntil(async () => (await notificationCenter()).requests === 1)
        expect((await notificationCenter()).settingsOpened).toBe(0)

        await byTestId('stop-running').click()
        await setPermission('notDetermined', 'notSupported')
        await startTimerOn('Second timer')
        await expectNoPrompt()
    })

    it('explains how to turn notifications back on when they are off', async () => {
        await setPermission('denied', 'disabled')

        await startTimerOn('Denied timer')
        await expect(byTestId('notifications-instructions')).toHaveText(expect.stringContaining('turn on Allow notifications and Badge application icon'))

        await byTestId('notifications-open-settings').click()
        await expect(byTestId('notifications-dialog')).not.toBeDisplayed()
        expect((await notificationCenter()).settingsOpened).toBe(1)
    })

    it('does not ask when badges are already allowed', async () => {
        await startTimerOn('Allowed timer')
        await expectNoPrompt()
    })

    it('does not ask again after skipping', async () => {
        await setPermission('notDetermined', 'notSupported')

        await startTimerOn('First timer')
        await byTestId('notifications-skip').click()
        await expect(byTestId('notifications-dialog')).not.toBeDisplayed()
        expect((await notificationCenter()).requests).toBe(0)

        await byTestId('stop-running').click()
        await startTimerOn('Second timer')
        await expectNoPrompt()
    })

    it('shows the permission in Settings and offers to open the notification settings', async () => {
        await openSettings('general')
        await expect(byTestId('dock-timer-toggle')).toBeSelected()
        await expect(byTestId('notification-permission')).toHaveAttribute('data-state', 'allowed')

        await setPermission('authorized', 'disabled')
        await browser.execute(() => window.dispatchEvent(new Event('focus')))
        await expect(byTestId('notification-permission')).toHaveAttribute('data-state', 'notAllowed')
        await expect(byTestId('general-box')).toHaveText(expect.stringContaining('turn on Badge application icon'))

        await byTestId('notification-permission-open-settings').click()
        expect((await notificationCenter()).settingsOpened).toBe(1)
    })

    it('asks for permission from Settings', async () => {
        await setPermission('notDetermined', 'notSupported')
        await openSettings('general')
        await expect(byTestId('notification-permission')).toHaveAttribute('data-state', 'notAllowed')

        await byTestId('notification-permission-allow').click()
        await expect(byTestId('notification-permission')).toHaveAttribute('data-state', 'allowed')
        expect((await notificationCenter()).requests).toBe(1)
    })

    it('hides the timer on the Dock when turned off', async () => {
        await startTimerOn('Dock timer')
        await browser.waitUntil(async () => (await dockBadge()) !== '')

        await openSettings('general')
        await byTestId('dock-timer-toggle').click()
        await expect(byTestId('dock-timer-toggle')).not.toBeSelected()
        await expect(byTestId('notification-permission')).not.toBeExisting()
        expect(await dockBadge()).toBe('')

        await byTestId('dock-timer-toggle').click()
        await expect(byTestId('notification-permission')).toHaveAttribute('data-state', 'allowed')
        await browser.waitUntil(async () => (await dockBadge()) !== '')
    })

    it('does not ask on timer start when the Dock timer is off', async () => {
        await setPermission('notDetermined', 'notSupported')
        await openSettings('general')
        await byTestId('dock-timer-toggle').click()
        await expect(byTestId('dock-timer-toggle')).not.toBeSelected()
        expect((await notificationCenter()).requests).toBe(0)
        await byTestId('settings-close').click()

        await startTimerOn('Quiet timer')
        await expectNoPrompt()
    })

    it('reads the real permission from macOS', async () => {
        const permission = await browser.electron.execute(() => (globalThis as unknown as NotificationHooks).opentasklogTest.nativeNotificationSettings())
        expect(['notDetermined', 'denied', 'authorized', 'provisional']).toContain(permission?.authorization)
        expect(['notSupported', 'disabled', 'enabled']).toContain(permission?.badge)
    })
})
