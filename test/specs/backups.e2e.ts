import fs from 'node:fs'
import path from 'node:path'
import { browser, expect } from '@wdio/globals'
import { addTask, byTestId, openDialog, openTask, resetApp, taskRow } from '../pageobjects/app.ts'

const SCHEMA_VERSION = fs.readdirSync(path.resolve('src/main/migrations')).filter((f) => f.endsWith('.sql')).length

type TestHooks = {
    opentasklogTest: { backup: { folder: string; file: string; exportPath: string; opened: string[] }; backups: { tick(): void } }
}

const setExportPath = (file: string) =>
    browser.electron.execute((_electron, f) => {
        (globalThis as unknown as TestHooks).opentasklogTest.backup.exportPath = f
    }, file)

async function importFile(file: string) {
    await setBackupPaths('', file)
    await openDialog('open-settings', 'settings-dialog')
    await byTestId('backup-restore').click()
    await byTestId('backup-restore-confirm-button').click()
    await expect(byTestId('settings-dialog')).not.toBeDisplayed()
}

const NOW = 1765800000000
const task = (id: string, title: string) => ({ id, project_id: null, title, notes: '', done_at: null, created_at: NOW, updated_at: NOW, deleted_at: null })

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
        await expect(byTestId('backup-restore-confirm')).toHaveText(expect.stringContaining('Replace all your data with the data from Today at'))
        await expect(byTestId('backup-restore-confirm')).toHaveText(expect.stringContaining(backup))
        await byTestId('backup-restore-confirm-button').click()

        await expect(taskRow('Before the backup')).toBeDisplayed()
        await expect(taskRow('After the backup')).not.toBeExisting()
        await expect(byTestId('settings-dialog')).not.toBeDisplayed()
        expect(backupsIn(dir).length).toBe(2)
    })

    it('writes backups as JSON', async () => {
        await addTask('Write report')
        await chooseFolder()
        const [backup] = backupsIn(dir)
        expect(backup).toMatch(/\.json$/)
        const data = JSON.parse(fs.readFileSync(path.join(dir, backup), 'utf8'))
        expect(data.format).toBe('opentasklog')
        expect(data.schemaVersion).toBe(SCHEMA_VERSION)
        expect(data.tables.tasks.map((t: { title: string }) => t.title)).toEqual(['Write report'])
        expect(data.attachmentFiles).toBeUndefined()
    })

    it('exports all data and imports it', async () => {
        await addTask('Before the export')
        const file = path.join(dir, 'export.json')
        await setExportPath(file)
        await openDialog('open-settings', 'settings-dialog')
        await byTestId('export-data').click()
        await expect(byTestId('export-done')).toHaveText(`Exported to ${file}`)
        await closeSettings()
        await addTask('After the export')

        await importFile(file)
        await expect(taskRow('Before the export')).toBeDisplayed()
        await expect(taskRow('After the export')).not.toBeExisting()
    })

    it('imports JSON from an older version and migrates it', async () => {
        const file = path.join(dir, 'old.json')
        fs.writeFileSync(
            file,
            JSON.stringify({
                format: 'opentasklog',
                schemaVersion: 12,
                exportedAt: new Date(NOW).toISOString(),
                tables: {
                    tasks: [{ ...task('t1', 'Launch site'), start_date: null, due_date: null, repeat_rule: null, series_id: null, priority: 0 }],
                    subtasks: [{ id: 's1', task_id: 't1', title: 'Buy domain', done_at: null, position: 1, created_at: NOW, updated_at: NOW, deleted_at: null }],
                },
            }),
        )

        await importFile(file)
        await openTask('Launch site')
        await expect(byTestId('subtasks-count')).toHaveText('0/1')
    })

    it('refuses JSON from a newer version', async () => {
        const file = path.join(dir, 'new.json')
        fs.writeFileSync(file, JSON.stringify({ format: 'opentasklog', schemaVersion: SCHEMA_VERSION + 1, exportedAt: new Date().toISOString(), tables: {} }))
        await setBackupPaths(dir, file)

        await openDialog('open-settings', 'settings-dialog')
        await byTestId('backup-restore').click()
        await expect(byTestId('backup-error')).toHaveText('This backup was made by a newer version of OpenTasklog. Update the app to restore it.')
    })

    it('refuses JSON with an unknown column', async () => {
        const file = path.join(dir, 'bad.json')
        fs.writeFileSync(
            file,
            JSON.stringify({ format: 'opentasklog', schemaVersion: 1, exportedAt: new Date().toISOString(), tables: { tasks: [{ ...task('t1', 'A'), color: 'red' }] } }),
        )
        await setBackupPaths(dir, file)

        await openDialog('open-settings', 'settings-dialog')
        await byTestId('backup-restore').click()
        await expect(byTestId('backup-error')).toHaveText('bad.json isn\'t a valid OpenTasklog backup: there\'s no column "color" in "tasks"')
        await expect(byTestId('backup-restore-confirm')).not.toBeExisting()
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
