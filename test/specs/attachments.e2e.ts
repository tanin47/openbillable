import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { $, $$, browser, expect } from '@wdio/globals'
import { addTask, byTestId, openDialog, openTask, resetApp, setInput, taskRow } from '../pageobjects/app.ts'

type TestHooks = {
    opentasklogTest: {
        attachments: { savePath: string; opened: string[] }
        backup: { folder: string; file: string; exportPath: string }
    }
}

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const TIFF = Buffer.from(
    'SUkqAAgAAAAJAAABAwABAAAAAQAAAAEBAwABAAAAAQAAAAIBAwABAAAACAAAAAMBAwABAAAAAQAAAAYBAwABAAAAAQAAABEBBAABAAAAegAAABUBAwABAAAAAQAAABYBAwABAAAAAQAAABcBBAABAAAAAQAAAAAAAACA',
    'base64',
)
const STORE = path.resolve('test/data/attachments')

const sha256 = (data: Buffer | string) => createHash('sha256').update(data).digest('hex')
const attachment = (name: string) => $(`[data-testid="attachment"][data-name="${name}"]`)
const fileRow = (name: string) => $(`[data-testid="file-row"][data-name="${name}"]`)

const openedFiles = () => browser.electron.execute(() => (globalThis as unknown as TestHooks).opentasklogTest.attachments.opened)

const setSavePath = (file: string) =>
    browser.electron.execute((_electron, f) => {
        (globalThis as unknown as TestHooks).opentasklogTest.attachments.savePath = f
    }, file)

async function attach(...files: string[]) {
    const input = await byTestId('attachment-input')
    await browser.execute((el) => el.classList.remove('hidden'), input)
    await input.setValue(files.join('\n'))
    await browser.execute((el) => el.classList.add('hidden'), input)
}

async function sendFile(target: string, event: 'paste' | 'drop', name: string, type: string, text: string) {
    await browser.execute(
        (selector, kind, n, t, content) => {
            const data = new DataTransfer()
            data.items.add(new File([content], n, { type: t }))
            const el = document.querySelector(selector)!
            el.dispatchEvent(
                kind === 'paste'
                    ? new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
                    : new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }),
            )
        },
        `[data-testid="${target}"]`,
        event,
        name,
        type,
        text,
    )
}

describe('Attachments', () => {
    let dir: string
    let unique: string

    beforeEach(async () => {
        await resetApp()
        unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`
        dir = path.resolve('test/data/attachment-files', unique)
        fs.mkdirSync(dir, { recursive: true })
    })

    afterEach(() => fs.rmSync(dir, { recursive: true, force: true }))

    const writeFile = (name: string, content: Buffer | string) => {
        const file = path.join(dir, name)
        fs.writeFileSync(file, content)
        return file
    }

    it('attaches files from the file picker, shows image thumbnails and opens files', async () => {
        const notes = writeFile('notes.txt', `Meeting notes ${unique}`)
        const pixel = writeFile('pixel.png', PIXEL)
        await addTask('Write report')
        await openTask('Write report')

        await attach(notes, pixel)

        await expect(attachment('notes.txt')).toBeDisplayed()
        await expect(attachment('notes.txt').$('[data-testid="attachment-size"]')).toHaveText(`${Buffer.byteLength(`Meeting notes ${unique}`)} B`)
        await expect(attachment('pixel.png')).toBeDisplayed()
        await browser.waitUntil(() =>
            browser.execute(() => (document.querySelector('[data-testid="attachment-thumbnail"]') as HTMLImageElement | null)?.naturalWidth === 1),
        )
        expect(fs.readFileSync(path.join(STORE, sha256(`Meeting notes ${unique}`)), 'utf8')).toBe(`Meeting notes ${unique}`)

        fs.rmSync(notes)
        await attachment('notes.txt').$('[data-testid="attachment-open"]').click()
        await browser.waitUntil(async () => (await openedFiles()).length === 1)
        const [opened] = await openedFiles()
        expect(path.basename(opened)).toBe('notes.txt')
        expect(fs.readFileSync(opened, 'utf8')).toBe(`Meeting notes ${unique}`)
        await expect(byTestId('error')).not.toBeExisting()
    })

    it('previews images the browser cannot decode and falls back to an icon', async () => {
        await addTask('Write report')
        await openTask('Write report')
        await attach(writeFile('scan.tiff', TIFF))
        await expect(attachment('scan.tiff')).toBeDisplayed()

        const platform = await browser.execute(() => window.opentasklog.platform)
        if (platform === 'linux') {
            await expect(attachment('scan.tiff').$('[data-testid="attachment-thumbnail"]')).not.toBeExisting()
        } else {
            await browser.waitUntil(() =>
                browser.execute(() => {
                    const img = document.querySelector('[data-name="scan.tiff"] [data-testid="attachment-thumbnail"]') as HTMLImageElement | null
                    return !!img && img.complete && img.naturalWidth > 0
                }),
            )
            expect(fs.existsSync(path.join(STORE, 'thumbnails', `${sha256(TIFF)}.png`))).toBe(true)
        }

        await sendFile('detail-notes', 'paste', 'corrupt.png', 'image/png', `not really an image ${unique}`)
        await expect(attachment('corrupt.png')).toBeDisplayed()
        await expect(attachment('corrupt.png').$('[data-testid="attachment-thumbnail"]')).not.toBeExisting()
        await expect(attachment('corrupt.png').$('.ph-image')).toBeDisplayed()
    })

    it('attaches pasted images and dropped files', async () => {
        await addTask('Write report')
        await openTask('Write report')

        await sendFile('detail-notes', 'paste', 'image.png', 'image/png', `pasted ${unique}`)
        await expect(attachment('image.png')).toBeDisplayed()
        await expect(byTestId('detail-notes')).toHaveValue('')

        await sendFile('task-detail', 'drop', 'dropped.csv', 'text/csv', `a,b\n${unique}`)
        await expect(attachment('dropped.csv')).toBeDisplayed()
        expect(fs.readFileSync(path.join(STORE, sha256(`a,b\n${unique}`)), 'utf8')).toBe(`a,b\n${unique}`)
    })

    it('saves a copy and deletes an attachment', async () => {
        const notes = writeFile('notes.txt', `Save me ${unique}`)
        await addTask('Write report')
        await openTask('Write report')
        await attach(notes)
        await expect(attachment('notes.txt')).toBeDisplayed()

        const target = path.join(dir, 'saved.txt')
        await setSavePath(target)
        await attachment('notes.txt').moveTo()
        await attachment('notes.txt').$('[data-testid="attachment-save"]').click()
        await browser.waitUntil(() => fs.existsSync(target))
        expect(fs.readFileSync(target, 'utf8')).toBe(`Save me ${unique}`)

        await attachment('notes.txt').moveTo()
        await attachment('notes.txt').$('[data-testid="attachment-delete"]').click()
        await byTestId('attachment-delete-confirm').click()
        await expect(attachment('notes.txt')).not.toBeExisting()
        await expect(byTestId('nav-files')).not.toHaveText(expect.stringContaining('1'))
    })

    it('lists every stored file in the Files view', async () => {
        await addTask('Write report')
        await addTask('Plan launch')
        await openTask('Write report')
        await attach(writeFile('report.txt', `report ${unique}`))
        await expect(attachment('report.txt')).toBeDisplayed()
        await openTask('Plan launch')
        await attach(writeFile('plan.txt', `plan ${unique}`))
        await expect(attachment('plan.txt')).toBeDisplayed()

        await expect(byTestId('nav-files')).toHaveText(expect.stringContaining('2'))
        await byTestId('nav-files').click()
        await expect(byTestId('view-title')).toHaveText('Files')
        await expect(fileRow('report.txt').$('[data-testid="file-task"]')).toHaveText('Write report')
        await expect(fileRow('plan.txt').$('[data-testid="file-task"]')).toHaveText('Plan launch')

        await fileRow('report.txt').$('[data-testid="file-task"]').click()
        await expect(byTestId('detail-title')).toHaveValue('Write report')

        await byTestId('task-delete').click()
        await byTestId('task-delete-confirm').click()
        await expect(fileRow('report.txt')).not.toBeExisting()
        await expect(fileRow('plan.txt')).toBeDisplayed()
        await expect(byTestId('nav-files')).toHaveText(expect.stringContaining('1'))
    })

    it('shows an empty Files view', async () => {
        await byTestId('nav-files').click()
        await expect(byTestId('no-files')).toBeDisplayed()
    })

    it('carries attachments over to the next occurrence of a repeating task', async () => {
        await addTask('Weekly report')
        await openTask('Weekly report')
        await attach(writeFile('template.txt', `template ${unique}`))
        await expect(attachment('template.txt')).toBeDisplayed()
        const today = new Date()
        const pad = (n: number) => String(n).padStart(2, '0')
        await setInput('detail-due-date', `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`)
        await byTestId('detail-repeat').selectByAttribute('value', 'weekly')

        await taskRow('Weekly report').$('[data-testid="task-done"]').click()
        await $('[data-testid="open-tasks"] [data-testid="task-row"][data-task-title="Weekly report"]').waitForDisplayed()
        await $('[data-testid="open-tasks"] [data-testid="task-row"][data-task-title="Weekly report"] [data-testid="task-title"]').click()
        await expect(attachment('template.txt')).toBeDisplayed()

        await byTestId('nav-files').click()
        await expect($$('[data-testid="file-row"][data-name="template.txt"]')).toBeElementsArrayOfSize(2)
    })

    it('backs up attachments and restores them', async () => {
        const content = `backed up ${unique}`
        const backups = path.join(dir, 'backups')
        fs.mkdirSync(backups)
        await browser.electron.execute((_electron, f) => {
            (globalThis as unknown as TestHooks).opentasklogTest.backup.folder = f
        }, backups)
        await addTask('Write report')
        await openTask('Write report')
        await attach(writeFile('notes.txt', content))
        await expect(attachment('notes.txt')).toBeDisplayed()

        await openDialog('open-settings', 'settings-dialog')
        await byTestId('backup-choose').click()
        await expect(byTestId('backup-last')).toHaveText(expect.stringContaining('· 1 copy'))
        expect(fs.readFileSync(path.join(backups, 'opentasklog-attachments', sha256(content)), 'utf8')).toBe(content)
        const [backup] = fs.readdirSync(backups).filter((n) => n.endsWith('.json'))
        await browser.electron.execute((_electron, f) => {
            (globalThis as unknown as TestHooks).opentasklogTest.backup.file = f
        }, path.join(backups, backup))
        await byTestId('settings-dialog').$('button=Cancel').click()

        fs.rmSync(path.join(STORE, sha256(content)))
        await browser.refresh()
        await openTask('Write report')
        await expect(attachment('notes.txt').$('[data-testid="attachment-size"]')).toHaveText('Missing')

        await openDialog('open-settings', 'settings-dialog')
        await byTestId('backup-restore').click()
        await byTestId('backup-restore-confirm-button').click()
        await expect(byTestId('settings-dialog')).not.toBeDisplayed()
        await openTask('Write report')
        await expect(attachment('notes.txt').$('[data-testid="attachment-size"]')).toHaveText(`${Buffer.byteLength(content)} B`)
        expect(fs.readFileSync(path.join(STORE, sha256(content)), 'utf8')).toBe(content)
    })

    it('exports attachments inside the file and imports them', async () => {
        const content = `exported ${unique}`
        const file = path.join(dir, 'export.json')
        await browser.electron.execute((_electron, f) => {
            const backup = (globalThis as unknown as TestHooks).opentasklogTest.backup
            backup.exportPath = f
            backup.file = f
        }, file)
        await addTask('Write report')
        await openTask('Write report')
        await attach(writeFile('notes.txt', content))
        await expect(attachment('notes.txt')).toBeDisplayed()

        await openDialog('open-settings', 'settings-dialog')
        await byTestId('export-data').click()
        await expect(byTestId('export-done')).toHaveText(`Exported to ${file}`)
        const exported = JSON.parse(fs.readFileSync(file, 'utf8'))
        expect(Buffer.from(exported.attachmentFiles[sha256(content)], 'base64').toString()).toBe(content)
        expect(fs.readdirSync(dir)).not.toContain('opentasklog-attachments')
        await byTestId('settings-dialog').$('button=Cancel').click()

        fs.rmSync(path.join(STORE, sha256(content)))
        await openDialog('open-settings', 'settings-dialog')
        await byTestId('backup-restore').click()
        await byTestId('backup-restore-confirm-button').click()
        await expect(byTestId('settings-dialog')).not.toBeDisplayed()
        await openTask('Write report')
        await expect(attachment('notes.txt').$('[data-testid="attachment-size"]')).toHaveText(`${Buffer.byteLength(content)} B`)
        expect(fs.readFileSync(path.join(STORE, sha256(content)), 'utf8')).toBe(content)
    })

    it('moves attachments backed up under the old name', async () => {
        const content = `old backup ${unique}`
        const backups = path.join(dir, 'backups')
        fs.mkdirSync(path.join(backups, 'openbillable-attachments'), { recursive: true })
        fs.writeFileSync(path.join(backups, 'openbillable-attachments', 'old-file'), 'old')
        await browser.electron.execute((_electron, f) => {
            (globalThis as unknown as TestHooks).opentasklogTest.backup.folder = f
        }, backups)
        await addTask('Write report')
        await openTask('Write report')
        await attach(writeFile('notes.txt', content))
        await expect(attachment('notes.txt')).toBeDisplayed()

        await openDialog('open-settings', 'settings-dialog')
        await byTestId('backup-choose').click()
        await expect(byTestId('backup-last')).toHaveText(expect.stringContaining('· 1 copy'))
        expect(fs.existsSync(path.join(backups, 'openbillable-attachments'))).toBe(false)
        expect(fs.readFileSync(path.join(backups, 'opentasklog-attachments', 'old-file'), 'utf8')).toBe('old')
        expect(fs.readFileSync(path.join(backups, 'opentasklog-attachments', sha256(content)), 'utf8')).toBe(content)
    })
})
