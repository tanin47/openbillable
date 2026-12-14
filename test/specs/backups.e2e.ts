import fs from 'node:fs'
import path from 'node:path'
import { browser, expect } from '@wdio/globals'
import { addTask, byTestId, openDialog, resetApp, taskRow } from '../pageobjects/app.ts'

type TestHooks = { opentasklogTest: { backup: { folder: string; file: string; opened: string[] }; backups: { tick(): void } } }

const setBackupPaths = (folder: string, file = '') =>
    browser.electron.execute(
        (_electron, f, b) => {
            const backup = (globalThis as unknown as TestHooks).opentasklogTest.backup
            backup.folder = f
            backup.file = b
        },
        folder,
        file,
    )

const openedFolders = () => browser.electron.execute(() => (globalThis as unknown as TestHooks).opentasklogTest.backup.opened)

const tick = () => browser.electron.execute(() => (globalThis as unknown as TestHooks).opentasklogTest.backups.tick())

const backupsIn = (dir: string) =>
    fs
        .readdirSync(dir)
        .filter((name) => /^(opentasklog|openbillable)-backup-/.test(name))
        .sort((a, b) => a.slice(a.indexOf('-backup-')).localeCompare(b.slice(b.indexOf('-backup-'))))

async function chooseFolder() {
    await openDialog('open-settings', 'settings-dialog')
    await byTestId('backup-choose').click()
    await expect(byTestId('backup-last')).toHaveText(expect.stringContaining('Last backup Today at'))
}

async function closeSettings() {
    await byTestId('settings-dialog').$('button=Cancel').click()
    await expect(byTestId('settings-dialog')).not.toBeDisplayed()
}

describe('Backups', () => {
    let dir: string

    beforeEach(async () => {
        await resetApp()
        dir = path.resolve('test/data/backups', `${Date.now()}-${Math.random().toString(36).slice(2)}`)
        fs.mkdirSync(dir, { recursive: true })
        await setBackupPaths(dir)
    })

    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

    it('backs up to the chosen folder right away', async () => {
        await addTask('Write report')
        await openDialog('open-settings', 'settings-dialog')
        await expect(byTestId('settings-dialog')).toHaveText(expect.stringContaining('every 30 minutes'))
        await expect(byTestId('backup-folder')).not.toBeExisting()
        await expect(byTestId('backup-now')).not.toBeExisting()

        await byTestId('backup-choose').click()
        await expect(byTestId('backup-folder')).toHaveValue(dir)
        await expect(byTestId('backup-folder')).toHaveAttribute('readonly')
        await expect(byTestId('backup-last')).toHaveText(expect.stringContaining('· 1 copy'))
        expect(backupsIn(dir).length).toBe(1)

        await byTestId('backup-now').click()
        await expect(byTestId('backup-last')).toHaveText(expect.stringContaining('· 2 copies'))
        expect(backupsIn(dir).length).toBe(2)
    })

    it('backs up on schedule only when something changed', async () => {
        await chooseFolder()
        await closeSettings()
        expect(backupsIn(dir).length).toBe(1)

        await tick()
        expect(backupsIn(dir).length).toBe(1)

        await addTask('Write report')
        await tick()
        expect(backupsIn(dir).length).toBe(2)

        await tick()
        expect(backupsIn(dir).length).toBe(2)
    })

    it('keeps the latest 100 copies, including ones made under the old name', async () => {
        const old = Array.from(
            { length: 105 },
            (_, i) => `${i % 2 ? 'opentasklog' : 'openbillable'}-backup-2020-01-01T00-00-00.${String(i).padStart(3, '0')}Z.sqlite`,
        )
        for (const name of old) fs.writeFileSync(path.join(dir, name), '')
        fs.writeFileSync(path.join(dir, 'notes.txt'), '')

        await chooseFolder()
        await expect(byTestId('backup-last')).toHaveText(expect.stringContaining('· 100 copies'))
        const kept = backupsIn(dir)
        expect(kept.length).toBe(100)
        expect(kept.slice(0, 99)).toEqual(old.slice(6))
        expect(kept[99]).not.toContain('2020-01-01')
        expect(fs.existsSync(path.join(dir, 'notes.txt'))).toBe(true)
    })

    it('restores a backup after saving the current data', async () => {
        await addTask('Before the backup')
        await chooseFolder()
        await closeSettings()
        await addTask('After the backup')
        const [backup] = backupsIn(dir)
        await setBackupPaths(dir, path.join(dir, backup))

        await openDialog('open-settings', 'settings-dialog')
        await byTestId('backup-restore').click()
        await expect(byTestId('backup-restore-confirm')).toHaveText(expect.stringContaining('Replace all your data with the backup from Today at'))
        await expect(byTestId('backup-restore-confirm')).toHaveText(expect.stringContaining(backup))
        await byTestId('backup-restore-confirm-button').click()

        await expect(taskRow('Before the backup')).toBeDisplayed()
        await expect(taskRow('After the backup')).not.toBeExisting()
        await expect(byTestId('settings-dialog')).not.toBeDisplayed()
        expect(backupsIn(dir).length).toBe(2)
    })

    it('refuses a file that is not a backup', async () => {
        const file = path.join(dir, 'notes.sqlite')
        fs.writeFileSync(file, 'not a database')
        await setBackupPaths(dir, file)

        await openDialog('open-settings', 'settings-dialog')
        await byTestId('backup-restore').click()
        await expect(byTestId('backup-error')).toHaveText("notes.sqlite isn't an OpenTasklog backup")
        await expect(byTestId('backup-restore-confirm')).not.toBeExisting()
    })

    it('shows the backup folder in the file manager', async () => {
        await chooseFolder()
        await expect(byTestId('backup-show')).toHaveText(process.platform === 'darwin' ? 'Show in Finder' : process.platform === 'win32' ? 'Show in File Explorer' : 'Open folder')
        await byTestId('backup-show').click()
        await browser.waitUntil(async () => (await openedFolders()).length > 0)
        expect(await openedFolders()).toEqual([dir])
    })

    it('turns off backups', async () => {
        await chooseFolder()
        await byTestId('backup-off').click()
        await expect(byTestId('backup-folder')).not.toBeExisting()
        await closeSettings()

        await addTask('Write report')
        await tick()
        expect(backupsIn(dir).length).toBe(1)
    })

    it('shows an error when the backup folder is gone', async () => {
        await chooseFolder()
        fs.rmSync(dir, { recursive: true, force: true })
        await byTestId('backup-now').click()
        await expect(byTestId('backup-error')).toHaveText(`The backup folder ${dir} can't be found`)
        fs.mkdirSync(dir, { recursive: true })
    })
})
