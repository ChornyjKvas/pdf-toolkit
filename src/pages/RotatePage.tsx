import { useInitialFiles } from '../lib/useInitialFiles'
import { useEffect, useRef, useState } from 'react'
import { ToolWorkspace } from '../components/ToolWorkspace'
import { WorkspaceFilePicker } from '../components/WorkspaceFilePicker'
import { RotateOptions } from '../components/RotateOptions'
import { formatSize, LARGE_SELECTION_BYTES, validateFile } from '../lib/pdf/files'
import { PdfMergeError } from '../lib/pdf/merge'
import { parsePageRanges, RangeValidationError } from '../lib/pdf/ranges'
import { rotatePdf, RotatePdfError } from '../lib/pdf/rotate'
import type { RotationDegrees } from '../lib/pdf/rotate'
import { sourceBasename } from '../lib/pdf/split'

export function RotatePage({ initialFiles }: { initialFiles?: File[] } = {}) {
  useInitialFiles(initialFiles, chooseFiles)
  const [file, setFile] = useState<File | null>(null)
  const [pageCount, setPageCount] = useState<number | null>(null)
  const [mode, setMode] = useState<'all' | 'selected'>('all')
  const [angle, setAngle] = useState<RotationDegrees>(90)
  const [expression, setExpression] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState<'checking' | 'processing' | null>(null)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ name: string; url: string } | null>(null)
  const operation = useRef(0)
  const locked = useRef(false)
  const urlRef = useRef<string | null>(null)

  useEffect(() => () => {
    operation.current += 1
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
  }, [])

  function invalidate() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
    setResult(null)
    setError('')
  }

  function reset() {
    invalidate(); setFile(null); setPageCount(null); setMode('all'); setAngle(90); setExpression(''); setTouched(false)
  }

  async function chooseFiles(incoming: File[]) {
    if (!incoming.length || locked.current) return
    const token = ++operation.current
    reset()
    if (incoming.length !== 1) { setError('Choose exactly one source PDF. Drop one file at a time.'); return }
    locked.current = true
    setFile(incoming[0]); setBusy('checking')
    try {
      const count = await validateFile(incoming[0])
      if (token === operation.current) setPageCount(count)
    } catch (reason) {
      if (token === operation.current) setError(reason instanceof Error ? reason.message : 'Could not read this PDF. Try another file.')
    } finally {
      if (token === operation.current) { locked.current = false; setBusy(null) }
    }
  }

  let selectedCount = mode === 'all' ? pageCount ?? 0 : 0
  let normalized = ''
  let rangeError = ''
  if (pageCount !== null && mode === 'selected') {
    try { const selection = parsePageRanges(expression, pageCount, 'extract'); selectedCount = selection.pages.length; normalized = selection.normalized }
    catch (reason) { if (touched || expression.length > 0) rangeError = reason instanceof Error ? reason.message : 'Enter a valid page selection.' }
  }
  const eligible = !!file && selectedCount > 0 && !rangeError && !busy
  const summary = pageCount === null ? 'Choose a PDF to select pages.' : mode === 'all' ? `All ${pageCount} ${pageCount === 1 ? 'page' : 'pages'} selected. Original page order is preserved.` : selectedCount ? `${selectedCount} ${selectedCount === 1 ? 'page' : 'pages'} selected · Targets: ${normalized}. Original page order is preserved.` : 'Enter a valid selection of pages to rotate.'

  async function process() {
    if (!eligible || !file || locked.current) return
    locked.current = true
    const token = ++operation.current
    invalidate(); setBusy('processing')
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (token !== operation.current) return
      const output = await rotatePdf(bytes, mode === 'all' ? { mode: 'all' } : { mode: 'selected', expression }, angle)
      if (token !== operation.current) return
      const url = URL.createObjectURL(new Blob([output], { type: 'application/pdf' }))
      urlRef.current = url
      setResult({ name: `${sourceBasename(file.name)}-rotated.pdf`, url })
    } catch (reason) {
      if (token === operation.current) setError(reason instanceof PdfMergeError || reason instanceof RangeValidationError || reason instanceof RotatePdfError ? reason.message : 'Could not create the rotated PDF. Try a smaller file or select it again.')
    } finally {
      if (token === operation.current) { locked.current = false; setBusy(null) }
    }
  }

  return (
    <ToolWorkspace
      toolId="rotate"
      files={<>
        {file && <div className="split-source"><strong>{file.name}</strong><p>{formatSize(file.size)} · {pageCount !== null ? `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}` : busy === 'checking' ? 'Checking PDF…' : 'Not ready'}</p></div>}
        <WorkspaceFilePicker hasFiles={!!file} disabled={!!busy} onFiles={(incoming) => void chooseFiles(incoming)} onClear={() => { if (locked.current) return; operation.current += 1; reset() }} />
        {file && file.size > LARGE_SELECTION_BYTES && <p className="merge-warning" role="status">Large file ({formatSize(file.size)}). Try a smaller PDF if your browser slows down or runs out of memory.</p>}
      </>}
      output={<>
        <button type="button" className="primary-link" disabled={!eligible} onClick={() => void process()}>{busy === 'processing' ? 'Rotating…' : 'Rotate PDF'}</button>
        <p className="merge-status" role="status">{busy === 'checking' ? 'Checking PDF on your device…' : busy === 'processing' ? 'Rotating on your device… Please keep this page open.' : result ? 'Rotated PDF ready. Download below.' : ''}</p>
        {error && <p className="merge-error" role="alert">{error}</p>}
        {!(busy || result) && <p className="workspace-empty">The rotated PDF will appear here.</p>}
        {result && <div className="merge-result"><a className="primary-link" href={result.url} download={result.name}>Download {result.name}</a></div>}
      </>}
    >
      {pageCount !== null ? <>
        <RotateOptions mode={mode} expression={expression} angle={angle} disabled={pageCount === null || !!busy} error={rangeError} summary={summary} onMode={(value) => { if (locked.current) return; invalidate(); setMode(value) }} onExpression={(value) => { if (locked.current) return; invalidate(); setExpression(value); setTouched(true) }} onAngle={(value) => { if (locked.current) return; invalidate(); setAngle(value) }} onBlur={() => setTouched(true)} />
      </> : <p className="workspace-empty">Choose a PDF to set pages and rotation.</p>}
    </ToolWorkspace>
  )
}
