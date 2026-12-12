import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { EditorPreview } from '../components/EditorPreview'
import { FileDropSurface } from '../components/FileDropSurface'
import { fileFormat } from '../lib/fileFormat'
import { extractPdfText } from '../lib/fileConversion'
import { exportPages, pagesFromFile, type EditorDraft, type EditorPage } from '../lib/pdf/editor'
import { validateFile } from '../lib/pdf/files'
import { parsePageRanges } from '../lib/pdf/ranges'
import { sourceBasename } from '../lib/pdf/split'
import FileOperation from './FileOperation'

type Mode = 'Pages' | 'Insert PDF' | 'Page ranges' | 'Edit text'
type EditorProps = { files: File[]; drafts: WeakMap<File, EditorDraft> }
type Download = { name: string; url: string }

export default function DocumentEditor({ file, files, drafts }: EditorProps & { file?: File }) {
  return <section className="studio">
    <header className="desk-heading"><div><Link className="back-files" to="/">← Your files</Link><h1>Document editor</h1></div>
      {file && <span className="source-name">{file.name}</span>}
    </header>
    {!file ? <p className="studio-empty">Choose a file in <Link to="/">Your files</Link> to open the editor.</p>
      : fileFormat(file) === 'pdf' ? <PdfEditor file={file} files={files} drafts={drafts} />
      : <div className="desk-panel text-workspace"><h2>Edit text</h2><FileOperation file={file} operation="text" /></div>}
  </section>
}

function TextInspector({ page, onApply }: { page: EditorPage; onApply: (value: string) => void }) {
  const [value, setValue] = useState(page.text ?? '')
  const [reading, setReading] = useState(page.text === undefined)
  const [error, setError] = useState('')
  useEffect(() => {
    if (page.text !== undefined) return
    const controller = new AbortController()
    void extractPdfText(page.source, controller.signal, page.number).then(text => {
      if (!controller.signal.aborted) setValue(text)
    }).catch(() => { if (!controller.signal.aborted) setError('Could not read the text on this page.') })
      .finally(() => { if (!controller.signal.aborted) setReading(false) })
    return () => controller.abort()
  }, [page.source, page.number, page.text])
  return <><p>Applying text replaces this page with a new text layout. Other pages keep their artwork.</p>
    <label>Page text<textarea disabled={reading} value={value} onChange={event => setValue(event.target.value)} /></label>
    {reading && <p role="status">Reading text…</p>}{error && <p role="alert">{error}</p>}
    <button disabled={reading || !value.trim()} onClick={() => onApply(value)}>Apply text to page</button>
  </>
}

function PdfEditor({ file, files, drafts }: EditorProps & { file: File }) {
  const [saved] = useState(() => drafts.get(file))
  const [pages, setPages] = useState<EditorPage[]>(saved?.pages ?? [])
  const [index, setIndex] = useState(saved?.index ?? 0)
  const [undo, setUndo] = useState<EditorDraft[]>([])
  const [mode, setMode] = useState<Mode>('Pages')
  const [range, setRange] = useState('')
  const [insertIndex, setInsertIndex] = useState(0)
  const [busy, setBusy] = useState(!saved)
  const [error, setError] = useState('')
  const [downloads, setDownloads] = useState<Download[]>([])
  const urls = useRef<string[]>([])
  const alive = useRef(false)
  const page = pages[index]
  const sources = files.filter(item => item !== file && fileFormat(item) === 'pdf')
  const appendedSource = sources[insertIndex]
  useEffect(() => {
    alive.current = true
    let cancelled = false
    if (!saved) void validateFile(file).then(count => { if (!cancelled) setPages(pagesFromFile(file, count)) })
      .catch(reason => { if (!cancelled) setError(reason.message) })
      .finally(() => { if (!cancelled) setBusy(false) })
    return () => {
      cancelled = true
      alive.current = false
      urls.current.forEach(url => URL.revokeObjectURL(url))
    }
  }, [file, saved])
  useEffect(() => {
    if (pages.length) drafts.set(file, { pages, index })
  }, [drafts, file, pages, index])

  function clearOutput() {
    urls.current.forEach(url => URL.revokeObjectURL(url))
    urls.current = []
    setDownloads([])
    setError('')
  }
  function apply(next: EditorPage[], position: number) {
    clearOutput()
    setUndo(history => [...history.slice(-19), { pages, index }])
    setPages(next)
    setIndex(position)
  }
  function move(direction: number) {
    const next = pages.slice()
    next.splice(index, 1)
    next.splice(index + direction, 0, page)
    apply(next, index + direction)
  }
  async function insert(sources: File[]) {
    if (!sources.length || busy || !page) return
    clearOutput()
    setBusy(true)
    try {
      const inserts: EditorPage[] = []
      for (const source of sources) inserts.push(...pagesFromFile(source, await validateFile(source)))
      if (alive.current) apply([...pages, ...inserts], pages.length)
    } catch (reason) { if (alive.current) setError(reason instanceof Error ? reason.message : 'Could not insert this PDF.') }
    finally { if (alive.current) setBusy(false) }
  }
  async function save(groups: {name: string; pages: EditorPage[]}[]) {
    if (busy) return
    clearOutput()
    setBusy(true)
    try {
      const results: Download[] = []
      for (const group of groups) {
        const bytes = await exportPages(group.pages)
        if (!alive.current) return
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
        urls.current.push(url)
        results.push({ name: group.name, url })
      }
      setDownloads(results)
      if (results.length === 1) {
        const anchor = document.createElement('a')
        anchor.href = results[0].url
        anchor.download = results[0].name
        document.body.append(anchor)
        try { anchor.click() } finally { anchor.remove() }
      }
    } catch (reason) {
      if (alive.current) { clearOutput(); setError(reason instanceof Error ? reason.message : 'Export failed.') }
    } finally { if (alive.current) setBusy(false) }
  }
  const base = sourceBasename(file.name)
  function rangeAction(action: 'extract' | 'split' | 'rotate' | 'remove') {
    try {
      const selection = parsePageRanges(range, pages.length, action === 'split' ? 'files' : 'extract')
      if (action === 'split') {
        void save(selection.groups.map(group => ({ name: base + '-pages-' + group.label + '.pdf', pages: group.pages.map(n => pages[n - 1]) })))
      } else if (action === 'extract') {
        void save([{ name: base + '-extracted.pdf', pages: selection.pages.map(n => pages[n - 1]) }])
      } else if (action === 'rotate') {
        const selected = new Set(selection.pages)
        apply(pages.map((p, n) => selected.has(n + 1) ? { ...p, rotation: (p.rotation + 90) % 360 } : p), index)
      } else {
        const removed = new Set(selection.pages)
        const kept = pages.filter((_, n) => !removed.has(n + 1))
        if (!kept.length) throw Error('Keep at least one page in the document.')
        apply(kept, Math.max(0, kept.indexOf(page)))
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Check the page range.') }
  }

  return <>
    {page && !busy && <FileDropSurface onFiles={insert} label="Drop PDFs to append pages" />}
    <div className="studio-bar"><div className="mode-strip" aria-label="Editing tools">
      {(['Pages', 'Insert PDF', 'Page ranges', 'Edit text'] as const).map(tool =>
        <button key={tool} aria-pressed={mode === tool} disabled={busy || !page} onClick={() => { setMode(tool); setError('') }}>{tool}</button>)}
    </div><div className="save-strip">
      <button disabled={busy || !undo.length} onClick={() => {
        const last = undo[undo.length - 1]
        clearOutput(); setPages(last.pages); setIndex(last.index); setUndo(undo.slice(0, -1))
      }}>Undo</button>
      <button className="studio-primary" disabled={busy || !page} onClick={() => void save([{ name: base + '-edited.pdf', pages }])}>Export PDF</button>
    </div></div>
    {busy && <p className="desk-message" role="status">Preparing document…</p>}
    {error && <p className="desk-message merge-error" role="alert">{error}</p>}
    {downloads.length > 0 && <div className="desk-downloads" aria-label="Exported files"><strong>Ready to save</strong>
      {downloads.map(result => <a key={result.url} download={result.name} href={result.url}>Download {result.name}</a>)}</div>}
    {page && <div className="studio-body"><div className="studio-stage">
      <div className="page-nav"><button aria-label="Previous page" disabled={busy || index === 0} onClick={() => setIndex(index - 1)}>←</button>
        <label>Page <select aria-label="Current page" value={index} disabled={busy} onChange={event => setIndex(Number(event.target.value))}>
          {pages.map((_, n) => <option key={n} value={n}>{n + 1}</option>)}</select> of {pages.length}</label>
        <button aria-label="Next page" disabled={busy || index === pages.length - 1} onClick={() => setIndex(index + 1)}>→</button></div>
      <div className="page-surface"><EditorPreview key={files.indexOf(page.source) + ':' + page.source.name + ':' + page.source.lastModified + ':' + page.source.size} page={page} /></div>
      <p className="page-credit">{page.source.name} · Source page {page.number}</p>
    </div><aside className="studio-inspector"><h2>{mode}</h2>
      <fieldset disabled={busy}>
      {mode === 'Pages' && <>
        <p>Page {index + 1} of {pages.length}</p>
        <div className="inspector-pair"><button disabled={index === 0} onClick={() => move(-1)}>Move earlier</button><button disabled={index === pages.length - 1} onClick={() => move(1)}>Move later</button></div>
        <div className="inspector-pair">{([-90, 90] as const).map(angle => <button key={angle} onClick={() => apply(pages.map((p, n) => n === index ? { ...p, rotation: (p.rotation + angle + 360) % 360 } : p), index)}>{angle === 90 ? 'Rotate right' : 'Rotate left'}</button>)}</div>
        <button className="remove-page" disabled={pages.length < 2} onClick={() => apply(pages.filter((_, n) => n !== index), Math.min(index, pages.length - 2))}>Remove page</button>
      </>}
      {mode === 'Insert PDF' && <><p>Append every page of another PDF to this document.</p>
        {sources.length > 0 && <><label>From your files<select value={insertIndex} onChange={event => setInsertIndex(Number(event.target.value))}>{sources.map((item, n) => <option key={n} value={n}>{item.name}</option>)}</select></label>
          <button onClick={() => void insert([appendedSource])}>Append PDF</button>
          {sources.length > 1 && <button onClick={() => void insert(sources)}>Append all {sources.length} PDFs</button>}</>}
        <label className="workspace-picker">Choose another PDF<input type="file" multiple accept=".pdf,application/pdf" onChange={event => { void insert(Array.from(event.target.files ?? [])); event.target.value = '' }} /></label>
      </>}
      {mode === 'Page ranges' && <><label>Page numbers<input placeholder="1–3, 5" value={range} onChange={event => { clearOutput(); setRange(event.target.value.replaceAll('–', '-')) }} /></label>
        <button onClick={() => rangeAction('extract')}>Extract to one PDF</button><button onClick={() => rangeAction('split')}>Split into separate PDFs</button><button onClick={() => rangeAction('rotate')}>Rotate range right</button><button className="remove-page" onClick={() => rangeAction('remove')}>Remove range</button></>}
      {mode === 'Edit text' && <TextInspector key={index + ':' + (page.text === undefined ? 'original' : 'edited')} page={page} onApply={value => {
        apply(pages.map((p, n) => n === index ? { ...p, text: value } : p), index)
        setMode('Pages')
      }} />}
      </fieldset>
    </aside></div>}
  </>
}
