import { useInitialFiles } from '../lib/useInitialFiles'
import { useEffect, useRef, useState } from 'react'
import { ToolWorkspace } from '../components/ToolWorkspace'
import { WorkspaceFilePicker } from '../components/WorkspaceFilePicker'
import { ORGANIZER_PAGE_SIZE, OrganizerGrid } from '../components/OrganizerGrid'
import { organizePdf, OrganizePdfError, originalPages } from '../lib/pdf/organize'
import type { OrganizedPage } from '../lib/pdf/organize'
import { formatSize, LARGE_SELECTION_BYTES, validateFile } from '../lib/pdf/files'
import { PdfMergeError } from '../lib/pdf/merge'
import { sourceBasename } from '../lib/pdf/split'

export default function OrganizerPage({ initialFiles }: { initialFiles?: File[] } = {}) {
  useInitialFiles(initialFiles, choose)
  const [file, setFile] = useState<File | null>(null)
  const [sourceId, setSourceId] = useState(0)
  const [count, setCount] = useState<number | null>(null)
  const [pages, setPages] = useState<OrganizedPage[]>([])
  const [previous, setPrevious] = useState<OrganizedPage[] | null>(null)
  const [batch, setBatch] = useState(0)
  const [busy, setBusy] = useState<'checking' | 'exporting' | null>(null)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ url: string; name: string } | null>(null)
  const locked = useRef(false)
  const operation = useRef(0)
  const urlRef = useRef<string | null>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const movedFocus = useRef<{ id: number; direction: -1 | 1 } | null>(null)
  useEffect(() => {
    const moved = movedFocus.current
    if (!moved) return
    movedFocus.current = null
    const card = gridRef.current?.querySelector('[data-page-id="' + moved.id + '"]')
    const preferred = card?.querySelector<HTMLButtonElement>('button[data-move="' + moved.direction + '"]')
    const fallback = card?.querySelector<HTMLButtonElement>('button[data-move="' + -moved.direction + '"]')
    ;(preferred?.disabled ? fallback : preferred)?.focus()
  }, [pages])
  useEffect(() => () => { operation.current += 1; if (urlRef.current) URL.revokeObjectURL(urlRef.current); urlRef.current = null }, [])

  function invalidate() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null; setResult(null); setError('')
  }
  function resetSource() { invalidate(); setFile(null); setCount(null); setPages([]); setPrevious(null); setBatch(0) }
  async function choose(incoming: File[]) {
    if (!incoming.length || locked.current) return
    const token = ++operation.current
    resetSource()
    setSourceId(token)
    if (incoming.length !== 1) { setError('Choose exactly one source PDF. Drop one file at a time.'); return }
    locked.current = true; setBusy('checking'); setFile(incoming[0])
    try {
      const pageCount = await validateFile(incoming[0])
      if (token === operation.current) { setCount(pageCount); setPages(originalPages(pageCount)) }
    } catch (reason) { if (token === operation.current) setError(reason instanceof Error ? reason.message : 'Could not read this PDF.') }
    finally { if (token === operation.current) { locked.current = false; setBusy(null) } }
  }
  function edit(next: OrganizedPage[]) {
    if (locked.current || !next.length) return
    invalidate(); setPrevious(pages); setPages(next)
  }
  function move(index: number, direction: -1 | 1) {
    if (locked.current) return
    const target = index + direction
    if (target < 0 || target >= pages.length) return
    const reordered = [...pages]
    ;[reordered[index], reordered[target]] = [reordered[target], reordered[index]]
    movedFocus.current = { id: pages[index].id, direction }
    edit(reordered)
    setBatch(Math.floor(target / ORGANIZER_PAGE_SIZE))
  }
  const changed = pages.length !== count || pages.some((page, index) => page.id !== index + 1 || page.rotation !== 0)
  const lastBatch = Math.max(0, Math.ceil(pages.length / ORGANIZER_PAGE_SIZE) - 1)
  const currentBatch = Math.min(batch, lastBatch)
  const start = currentBatch * ORGANIZER_PAGE_SIZE

  async function download() {
    if (!file || !pages.length || locked.current || busy) return
    locked.current = true; const token = ++operation.current
    invalidate(); setBusy('exporting')
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (token !== operation.current) return
      const output = await organizePdf(bytes, pages)
      if (token !== operation.current) return
      const url = URL.createObjectURL(new Blob([output], { type: 'application/pdf' }))
      urlRef.current = url
      const name = `${sourceBasename(file.name)}-organized.pdf`
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = name
      document.body.append(anchor)
      try { anchor.click() } finally { anchor.remove() }
      setResult({ url, name })
    } catch (reason) {
      if (token === operation.current) { invalidate(); setError(reason instanceof PdfMergeError || reason instanceof OrganizePdfError ? reason.message : 'Could not download this PDF. Try a smaller file or select it again.') }
    } finally { if (token === operation.current) { locked.current = false; setBusy(null) } }
  }

  return <ToolWorkspace
    toolId="organize"
    editLabel="Pages"
    files={<>
      {file && <div className="split-source"><strong>{file.name}</strong><p>{formatSize(file.size)} · {count !== null ? `${count} source ${count === 1 ? 'page' : 'pages'}` : busy === 'checking' ? 'Checking PDF…' : 'Not ready'}</p></div>}
      <WorkspaceFilePicker hasFiles={!!file} disabled={!!busy} onFiles={(incoming) => void choose(incoming)} onClear={() => { if (locked.current) return; operation.current += 1; resetSource() }} />
      {file && file.size > LARGE_SELECTION_BYTES && <p className="merge-warning" role="status">Large file ({formatSize(file.size)}). Try a smaller PDF if previews or export run out of memory.</p>}
    </>}
    output={<>
      <button className="primary-link" type="button" disabled={!pages.length || !!busy} onClick={() => void download()}>{busy === 'exporting' ? 'Preparing organized PDF…' : 'Download organized PDF'}</button>
      <p className="merge-status" role="status">{busy === 'checking' ? 'Checking PDF on your device…' : busy === 'exporting' ? 'Creating your organized PDF… Please keep this page open.' : result ? 'PDF ready. If the download did not start, use the link below.' : ''}</p>
      {error && <p className="merge-error" role="alert">{error}</p>}
      {!(busy || result) && <p className="workspace-empty">The organized PDF will appear here.</p>}
      {result && <div className="merge-result"><a className="primary-link" href={result.url} download={result.name}>Download {result.name}</a></div>}
    </>}
  >
    {count !== null ? <>
      <div className="organizer-toolbar"><p role="status">{pages.length} of {count} {count === 1 ? 'page' : 'pages'} kept · {changed ? 'Changes made' : 'Original layout'}</p>
        <button ref={undoButton} type="button" className="secondary-button" disabled={!previous || !!busy} onClick={() => { if (locked.current || !previous) return; invalidate(); setPages(previous); setPrevious(null) }}>Undo last edit</button>
        <button type="button" className="secondary-button" disabled={!changed || !!busy} onClick={() => { edit(originalPages(count)); setBatch(0) }}>Reset changes</button>
      </div>
      {lastBatch > 0 && <nav className="organizer-pagination" aria-label="Page groups">
        <button type="button" disabled={currentBatch === 0 || !!busy} onClick={() => setBatch(currentBatch - 1)}>Previous pages</button>
        <span>Positions {start + 1}–{Math.min(start + ORGANIZER_PAGE_SIZE, pages.length)} of {pages.length}</span>
        <button type="button" disabled={currentBatch === lastBatch || !!busy} onClick={() => setBatch(currentBatch + 1)}>Next pages</button>
      </nav>}
      <div ref={gridRef}><OrganizerGrid key={sourceId} file={file!} pages={pages.slice(start, start + ORGANIZER_PAGE_SIZE)} start={start} total={pages.length} disabled={!!busy} onMove={move} onRotate={(id, amount) => edit(pages.map((page) => page.id === id ? { ...page, rotation: (page.rotation + amount) % 360 } : page))} onRemove={(id) => { if (pages.length <= 1) return; edit(pages.filter((page) => page.id !== id)); setTimeout(() => undoButton.current?.focus(), 0) }} /></div>
      <details className="workspace-help">
        <summary>About page edits</summary>
        <p>Undo restores the last edit. Reset restores every original page. Editing may invalidate signatures or affect forms, bookmarks, and metadata.</p>
      </details>
    </> : <p className="workspace-empty">Choose a PDF to arrange its pages.</p>}
  </ToolWorkspace>
}
