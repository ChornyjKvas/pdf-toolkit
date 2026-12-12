import { useEffect, useRef, useState } from 'react'
import { extractPdfText, imagePdf, pagePng, textPdf, wordDocument, wordText } from '../lib/fileConversion'
import { fileFormat, type Operation } from '../lib/fileFormat'

export default function FileOperation({ file, operation }: { file: File; operation: Operation }) {
  const format = fileFormat(file)
  const needsText = operation === 'text' || operation === 'docx' || (operation === 'pdf' && (format === 'docx' || format === 'txt'))
  const [text, setText] = useState('')
  const [page, setPage] = useState('1')
  const [reading, setReading] = useState(needsText)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{url: string; name: string}>()
  const active = useRef<AbortController | null>(null)
  const url = useRef('')
  function invalidate() {
    active.current?.abort()
    if (url.current) URL.revokeObjectURL(url.current)
    url.current = ''
    setResult(undefined)
    setError('')
  }

  useEffect(() => {
    const controller = new AbortController()
    async function read() {
      if (!needsText) return
      try {
        let value: string
        if (format === 'pdf') value = await extractPdfText(file, controller.signal)
        else if (format === 'docx') value = wordText(new Uint8Array(await file.arrayBuffer()))
        else value = await file.text()
        if (!controller.signal.aborted) {
          setText(value)
          if (!value.trim()) setError('No readable text found. Scanned pages require OCR.')
        }
      } catch {
        if (!controller.signal.aborted) setError('Could not read the text. Check the file format and any password protection.')
      } finally { if (!controller.signal.aborted) setReading(false) }
    }
    void read()
    return () => {
      controller.abort()
      active.current?.abort()
      if (url.current) URL.revokeObjectURL(url.current)
    }
  }, [file, format, needsText])

  async function generate() {
    invalidate()
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    try {
      let blob: Blob
      let extension = 'pdf'
      if (operation === 'png') { blob = await pagePng(file, Number(page), controller.signal); extension = 'png' }
      else if (operation === 'docx') { blob = wordDocument(text); extension = 'docx' }
      else if (format === 'png' || format === 'jpg') blob = await imagePdf(file, format === 'png')
      else blob = await textPdf(text)
      if (controller.signal.aborted) return
      url.current = URL.createObjectURL(blob)
      const suffix = operation === 'png' ? '-page-' + page : operation === 'text' ? '-edited' : ''
      setResult({ url: url.current, name: (file.name.replace(/\.[^.]+$/, '') || 'document') + suffix + '.' + extension })
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Export failed.')
    } finally { if (!controller.signal.aborted) setBusy(false) }
  }
  return <section className="file-operation" aria-label="Export settings">
    {needsText && <p>Text is reflowed into a new document. Images, original layout and scanned text are omitted.</p>}
    {reading && <p role="status">Reading text…</p>}
    {operation === 'text' && !reading && <label>Document text<textarea value={text} disabled={busy} onChange={event => { invalidate(); setText(event.target.value) }} /></label>}
    {operation === 'png' && <label>Page to export<input type="number" min="1" step="1" value={page} disabled={busy} onChange={event => { invalidate(); setPage(event.target.value) }} /></label>}
    <button className="primary-link" disabled={busy || reading || (needsText && !text.trim()) || (operation === 'png' && !(Number(page) >= 1))} onClick={() => void generate()}>
      {busy ? 'Preparing…' : 'Create ' + (operation === 'png' ? 'PNG' : operation === 'docx' ? 'Word document' : 'PDF')}
    </button>
    {error && <p role="alert" className="merge-error">{error}</p>}
    {result && <a className="result-link" href={result.url} download={result.name}>Download {result.name}</a>}
  </section>
}
