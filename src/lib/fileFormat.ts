export type Format = 'pdf' | 'docx' | 'png' | 'jpg' | 'txt' | 'other'
export function fileFormat(file: File): Format {
  const ext = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase()
  if (ext === 'jpeg') return 'jpg'
  if (ext === 'pdf' || ext === 'docx' || ext === 'png' || ext === 'jpg' || ext === 'txt') return ext
  const mimeFormats: Record<string, Format> = {
    'application/pdf': 'pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'text/plain': 'txt',
    'image/png': 'png',
    'image/jpeg': 'jpg',
  }
  return mimeFormats[file.type] ?? 'other'
}
export type Operation = 'text' | 'docx' | 'png' | 'pdf'
