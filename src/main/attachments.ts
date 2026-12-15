import { createHash } from 'node:crypto'
import * as fs from 'node:fs'
import * as path from 'node:path'
import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import { pipeline } from 'node:stream/promises'
import type { Attachment, AttachmentDataInput, AttachmentFileInput, AttachmentWithTask } from '../shared/types'
import { transaction } from './database'
import { uuidv7 } from './uuid'

export const ATTACHMENT_SCHEME = 'ot-attachment'
export const BACKUP_ATTACHMENTS_DIR = 'opentasklog-attachments'
const LEGACY_BACKUP_ATTACHMENTS_DIR = 'openbillable-attachments'

const BROWSER_IMAGES = new Set([
  'image/png',
  'image/apng',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/avif',
  'image/bmp',
  'image/svg+xml',
  'image/x-icon',
  'image/vnd.microsoft.icon',
])


export interface AttachmentOptions {
  dir: string
  tempDir: string
  openFile(file: string): Promise<string>
  pickSavePath(name: string): Promise<string | null>
  makeThumbnail(file: string): Promise<Uint8Array | null>
}

export type Attachments = ReturnType<typeof createAttachments>
export type AttachmentHandlers = Attachments['handlers']

const COLUMNS = `a.id, a.task_id AS taskId, a.name, a.mime_type AS mimeType, a.size, a.sha256, a.created_at AS createdAt`

const safeName = (name: string) => name.replace(/[/\\:*?"<>|\u0000-\u001f]/g, '-').trim() || 'Untitled'

export function createAttachments(db: DatabaseSync, options: AttachmentOptions) {
  const all = <T>(sql: string, ...params: SQLInputValue[]): T[] =>
    db.prepare(sql).all(...params).map((row) => ({ ...row }) as T)
  const get = <T>(sql: string, ...params: SQLInputValue[]): T | null => {
    const row = db.prepare(sql).get(...params)
    return row ? ({ ...row } as T) : null
  }

  const stored = (sha256: string) => path.join(options.dir, sha256)

  const present = <T extends { sha256: string }>({ sha256, ...rest }: T) => ({ ...rest, missing: !fs.existsSync(stored(sha256)) })

  const find = (id: string) =>
    get<Omit<Attachment, 'missing'> & { sha256: string }>(
      `SELECT ${COLUMNS} FROM attachments a JOIN tasks t ON t.id = a.task_id
       WHERE a.id = ? AND a.deleted_at IS NULL AND t.deleted_at IS NULL`,
      id,
    )

  const requireFile = (id: string) => {
    const attachment = find(id)
    if (!attachment) throw new Error('Attachment not found')
    const file = stored(attachment.sha256)
    if (!fs.existsSync(file)) throw new Error(`${attachment.name} is missing from this computer`)
    return { attachment, file }
  }

  const requireTask = (id: string) => {
    if (!get('SELECT id FROM tasks WHERE id = ? AND deleted_at IS NULL', id)) throw new Error('Task not found')
  }

  async function place(dir: string, name: string, write: (temp: string) => Promise<void>) {
    const file = path.join(dir, name)
    if (fs.existsSync(file)) return
    const temp = path.join(dir, `.${name}.${uuidv7()}.tmp`)
    try {
      await write(temp)
      fs.renameSync(temp, file)
    } finally {
      fs.rmSync(temp, { force: true })
    }
  }

  async function storeFile(source: string): Promise<{ sha256: string; size: number }> {
    const stat = fs.statSync(source)
    if (!stat.isFile()) throw new Error(`${path.basename(source)} isn't a file`)
    const hash = createHash('sha256')
    await pipeline(fs.createReadStream(source), hash)
    const sha256 = hash.digest('hex')
    fs.mkdirSync(options.dir, { recursive: true })
    await place(options.dir, sha256, (temp) => fs.promises.copyFile(source, temp, fs.constants.COPYFILE_FICLONE))
    return { sha256, size: stat.size }
  }

  async function storeData(data: Uint8Array): Promise<{ sha256: string; size: number }> {
    const sha256 = createHash('sha256').update(data).digest('hex')
    fs.mkdirSync(options.dir, { recursive: true })
    await place(options.dir, sha256, (temp) => fs.promises.writeFile(temp, data))
    return { sha256, size: data.byteLength }
  }

  function insert(taskId: string, name: string, mimeType: string, file: { sha256: string; size: number }): string {
    const id = uuidv7()
    const now = Date.now()
    db.prepare(
      `INSERT INTO attachments (id, task_id, name, mime_type, size, sha256, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, taskId, safeName(path.basename(name)), mimeType || 'application/octet-stream', file.size, file.sha256, now, now)
    return id
  }

  const hashes = () => all<{ sha256: string }>('SELECT DISTINCT sha256 FROM attachments').map((r) => r.sha256)

  function copyMissing(from: string, to: string) {
    for (const sha256 of hashes()) {
      const source = path.join(from, sha256)
      const target = path.join(to, sha256)
      if (fs.existsSync(target) || !fs.existsSync(source)) continue
      fs.mkdirSync(to, { recursive: true })
      const temp = path.join(to, `.${sha256}.tmp`)
      try {
        fs.copyFileSync(source, temp, fs.constants.COPYFILE_FICLONE)
        fs.renameSync(temp, target)
      } finally {
        fs.rmSync(temp, { force: true })
      }
    }
  }

  return {
    async preview(id: string): Promise<{ file: string; mimeType: string } | null> {
      const attachment = find(id)
      if (!attachment || !attachment.mimeType.startsWith('image/')) return null
      const file = stored(attachment.sha256)
      if (!fs.existsSync(file)) return null
      if (BROWSER_IMAGES.has(attachment.mimeType)) return { file, mimeType: attachment.mimeType }
      const dir = path.join(options.dir, 'thumbnails')
      const thumbnail = path.join(dir, `${attachment.sha256}.png`)
      if (fs.existsSync(thumbnail)) return { file: thumbnail, mimeType: 'image/png' }
      fs.mkdirSync(dir, { recursive: true })
      // Windows picks a thumbnail handler by file extension, and stored files have none.
      const named = path.join(dir, `.${attachment.sha256}.${uuidv7()}${path.extname(attachment.name)}`)
      try {
        try {
          fs.linkSync(file, named)
        } catch {
          fs.copyFileSync(file, named)
        }
        const png = await options.makeThumbnail(named)
        if (!png) return null
        await place(dir, `${attachment.sha256}.png`, (temp) => fs.promises.writeFile(temp, png))
      } finally {
        fs.rmSync(named, { force: true })
      }
      return { file: thumbnail, mimeType: 'image/png' }
    },

    backUpTo(backupDir: string) {
      const legacy = path.join(backupDir, LEGACY_BACKUP_ATTACHMENTS_DIR)
      const current = path.join(backupDir, BACKUP_ATTACHMENTS_DIR)
      if (fs.existsSync(legacy) && !fs.existsSync(current)) fs.renameSync(legacy, current)
      copyMissing(options.dir, current)
    },

    storedFiles(): { sha256: string; path: string }[] {
      return hashes()
        .map((sha256) => ({ sha256, path: stored(sha256) }))
        .filter((f) => fs.existsSync(f.path))
    },

    restoreFiles(files: Record<string, string>) {
      for (const [sha256, base64] of Object.entries(files)) {
        const data = Buffer.from(base64, 'base64')
        if (createHash('sha256').update(data).digest('hex') !== sha256 || fs.existsSync(stored(sha256))) continue
        fs.mkdirSync(options.dir, { recursive: true })
        const temp = path.join(options.dir, `.${sha256}.tmp`)
        try {
          fs.writeFileSync(temp, data)
          fs.renameSync(temp, stored(sha256))
        } finally {
          fs.rmSync(temp, { force: true })
        }
      }
    },

    restoreFrom(backupDir: string) {
      copyMissing(path.join(backupDir, BACKUP_ATTACHMENTS_DIR), options.dir)
      copyMissing(path.join(backupDir, LEGACY_BACKUP_ATTACHMENTS_DIR), options.dir)
    },

    handlers: {
      listAttachments(taskId: string): Attachment[] {
        return all<Omit<Attachment, 'missing'> & { sha256: string }>(
          `SELECT ${COLUMNS} FROM attachments a WHERE a.task_id = ? AND a.deleted_at IS NULL ORDER BY a.created_at, a.id`,
          taskId,
        ).map(present)
      },

      listAllAttachments(): AttachmentWithTask[] {
        return all<Omit<AttachmentWithTask, 'missing'> & { sha256: string }>(
          `SELECT ${COLUMNS}, t.title AS taskTitle, t.project_id AS projectId
           FROM attachments a JOIN tasks t ON t.id = a.task_id
           WHERE a.deleted_at IS NULL AND t.deleted_at IS NULL ORDER BY a.created_at DESC, a.id DESC`,
        ).map(present)
      },

      async addAttachmentFiles(taskId: string, files: AttachmentFileInput[]): Promise<string[]> {
        requireTask(taskId)
        const prepared: (AttachmentFileInput & { file: { sha256: string; size: number } })[] = []
        for (const f of files) prepared.push({ ...f, file: await storeFile(f.path) })
        requireTask(taskId)
        return transaction(db, () => prepared.map((f) => insert(taskId, f.name || path.basename(f.path), f.mimeType, f.file)))
      },

      async addAttachmentData(taskId: string, input: AttachmentDataInput): Promise<string> {
        requireTask(taskId)
        const file = await storeData(input.data)
        requireTask(taskId)
        return insert(taskId, input.name, input.mimeType, file)
      },

      deleteAttachment(id: string): void {
        const now = Date.now()
        db.prepare('UPDATE attachments SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL').run(now, now, id)
      },

      async openAttachment(id: string): Promise<void> {
        const { attachment, file } = requireFile(id)
        const dir = path.join(options.tempDir, 'opentasklog-attachments', attachment.id)
        const copy = path.join(dir, attachment.name)
        fs.mkdirSync(dir, { recursive: true })
        try {
          fs.copyFileSync(file, copy)
        } catch (e) {
          if (!fs.existsSync(copy)) throw e
        }
        const failure = await options.openFile(copy)
        if (failure) throw new Error(`${attachment.name} can't be opened: ${failure}`)
      },

      async saveAttachmentAs(id: string): Promise<string | null> {
        const { attachment, file } = requireFile(id)
        const target = await options.pickSavePath(attachment.name)
        if (!target) return null
        await fs.promises.copyFile(file, target)
        return target
      },
    },
  }
}
