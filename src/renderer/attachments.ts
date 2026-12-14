import type { Attachment } from '../shared/types'

export const attachmentUrl = (id: string) => `ob-attachment://files/${id}`

export const isImage = (attachment: Attachment) => attachment.mimeType.startsWith('image/') && !attachment.missing

const ICONS: [RegExp, string][] = [
  [/^image\//, 'ph-image'],
  [/\.pdf$|^application\/pdf$/, 'ph-file-pdf'],
  [/^video\//, 'ph-file-video'],
  [/^audio\//, 'ph-file-audio'],
  [/\.(zip|gz|tgz|7z|rar)$|zip|compressed|x-tar/, 'ph-file-zip'],
  [/\.csv$|^text\/csv$/, 'ph-file-csv'],
  [/\.(xlsx?|numbers)$|spreadsheet|excel/, 'ph-file-xls'],
  [/\.(pptx?|key)$|presentation|powerpoint/, 'ph-file-ppt'],
  [/\.(docx?|pages|rtf)$|wordprocessing|msword/, 'ph-file-doc'],
  [/^text\//, 'ph-file-text'],
]

export function attachmentIcon(attachment: Attachment): string {
  const name = attachment.name.toLowerCase()
  return ICONS.find(([pattern]) => pattern.test(attachment.mimeType) || pattern.test(name))?.[1] ?? 'ph-file'
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`
}
