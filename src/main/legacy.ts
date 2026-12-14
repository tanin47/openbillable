import * as fs from 'node:fs'
import * as path from 'node:path'

export const LEGACY_NAME = 'openbillable'

export function migrateLegacyUserData(appData: string, userData: string) {
  const legacy = path.join(appData, LEGACY_NAME)
  const legacyDb = path.join(legacy, `${LEGACY_NAME}.sqlite`)
  if (!fs.existsSync(legacyDb) || fs.existsSync(path.join(userData, 'opentasklog.sqlite'))) return
  fs.mkdirSync(userData, { recursive: true })
  const moves: [string, string][] = [
    ...['', '-wal', '-shm'].map((suffix): [string, string] => [`${LEGACY_NAME}.sqlite${suffix}`, `opentasklog.sqlite${suffix}`]),
    [`${LEGACY_NAME}-before-restore.sqlite`, 'opentasklog-before-restore.sqlite'],
    ['integrations.json', 'integrations.json'],
    ['attachments', 'attachments'],
  ]
  for (const [from, to] of moves) {
    const source = path.join(legacy, from)
    const target = path.join(userData, to)
    if (fs.existsSync(source) && !fs.existsSync(target)) fs.renameSync(source, target)
  }
}
