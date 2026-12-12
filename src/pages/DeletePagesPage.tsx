import { useInitialFiles } from '../lib/useInitialFiles'
import { useEffect, useRef, useState } from 'react'
import { ToolWorkspace } from '../components/ToolWorkspace'
import { WorkspaceFilePicker } from '../components/WorkspaceFilePicker'
import { DeletePagesOptions } from '../components/DeletePagesOptions'
import { deletePages, DeletePagesError, getDeletionPlan } from '../lib/pdf/deletePages'
import type { DeletionPlan } from '../lib/pdf/deletePages'
import { formatSize, LARGE_SELECTION_BYTES, validateFile } from '../lib/pdf/files'
import { PdfMergeError } from '../lib/pdf/merge'
import { RangeValidationError } from '../lib/pdf/ranges'
import { sourceBasename } from '../lib/pdf/split'

export function DeletePagesPage({ initialFiles }: { initialFiles?: File[] } = {}) {
  useInitialFiles(initialFiles, chooseFiles)
  const [file, setFile] = useState<File | null>(null)
  const [pageCount, setPageCount] = useState<number | null>(null)
  const [expression, setExpression] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState<'checking' | 'processing' | null>(null)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ name: string; url: string; remaining: number } | null>(null)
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
    setResult(null); setError('')
  }

  function reset() { invalidate(); setFile(null); setPageCount(null); setExpression(''); setTouched(false) }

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

  let plan: DeletionPlan | null = null
  let rangeError = ''
  if (pageCount !== null) {
    try { plan = getDeletionPlan(expression, pageCount) }
    catch (reason) { if (touched || expression.length > 0) rangeError = reason instanceof Error ? reason.message : 'Enter a valid page selection.' }
  }
  const eligible = !!file && !!plan && !busy
  const summary = plan ? `Delete ${plan.deletedPages.length} ${plan.deletedPages.length === 1 ? 'page' : 'pages'}; keep ${plan.retainedPages.length} ${plan.retainedPages.length === 1 ? 'page' : 'pages'}.` : 'Choose a PDF and select one or more pages to delete.'

  async function process() {
    if (!eligible || !file || !plan || locked.current) return
    locked.current = true
    const token = ++operation.current
    invalidate(); setBusy('processing')
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (token !== operation.current) return
      const output = await deletePages(bytes, expression)
      if (token !== operation.current) return
      const url = URL.createObjectURL(new Blob([output], { type: 'application/pdf' }))
      urlRef.current = url
      setResult({ name: `${sourceBasename(file.name)}-pages-removed.pdf`, url, remaining: plan.retainedPages.length })
    } catch (reason) {
      if (token === operation.current) setError(reason instanceof PdfMergeError || reason instanceof RangeValidationError || reason instanceof DeletePagesError ? reason.message : 'Could not create the edited PDF. Try a smaller file or select it again.')
    } finally {
      if (token === operation.current) { locked.current = false; setBusy(null) }
    }
  }

  return (
    <ToolWorkspace
      toolId="delete"
      files={<>
        {file && <div className="split-source"><strong>{file.name}</strong><p>{formatSize(file.size)} · {pageCount !== null ? `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}` : busy === 'checking' ? 'Checking PDF…' : 'Not ready'}</p></div>}
        <WorkspaceFilePicker hasFiles={!!file} disabled={!!busy} onFiles={(incoming) => void chooseFiles(incoming)} onClear={() => { if (locked.current) return; operation.current += 1; reset() }} />
        {file && file.size > LARGE_SELECTION_BYTES && <p className="merge-warning" role="status">Large file ({formatSize(file.size)}). Try a smaller PDF if your browser slows down or runs out of memory.</p>}
      </>}
      output={<>
        <button type="button" className="primary-link" disabled={!eligible} onClick={() => void process()}>{busy === 'processing' ? 'Removing pages…' : 'Delete pages'}</button>
        <p className="merge-status" role="status">{busy === 'checking' ? 'Checking PDF on your device…' : busy === 'processing' ? 'Removing pages on your device… Please keep this page open.' : result ? `Edited PDF ready: ${result.remaining} ${result.remaining === 1 ? 'page' : 'pages'} remaining. Download below.` : ''}</p>
        {error && <p className="merge-error" role="alert">{error}</p>}
        {!(busy || result) && <p className="workspace-empty">The edited PDF will appear here.</p>}
        {result && <div className="merge-result"><a className="primary-link" href={result.url} download={result.name}>Download {result.name}</a></div>}
      </>}
    >
      {pageCount !== null ? <>
        <DeletePagesOptions expression={expression} disabled={pageCount === null || !!busy} error={rangeError} summary={summary} onExpression={(value) => { if (locked.current) return; invalidate(); setExpression(value); setTouched(true) }} onBlur={() => setTouched(true)} />
      </> : <p className="workspace-empty">Choose a PDF to select pages to remove.</p>}
    </ToolWorkspace>
  )
}
