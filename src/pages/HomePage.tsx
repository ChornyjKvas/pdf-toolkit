import { lazy, Suspense, useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileDropSurface } from '../components/FileDropSurface'
import { ToolIcon } from '../components/ToolIcon'
import { fileFormat, type Operation } from '../lib/fileFormat'
import { formatSize } from '../lib/pdf/files'

const FileOperation = lazy(() => import('./FileOperation'))

export function HomePage({ files, onFiles, index, select }: {
  files: File[]; onFiles: (files: File[]) => void; index: number; select: (index: number) => void
}) {
  const [converting, setConverting] = useState(false)
  const [target, setTarget] = useState<Operation>('docx')
  const navigate = useNavigate()
  const file = files[index]
  const format = file && fileFormat(file)
  const editable = format === 'pdf' || format === 'txt' || format === 'docx'
  const add = useCallback((incoming: File[]) => {
    if (incoming.length) onFiles([...files, ...incoming])
  }, [files, onFiles])
  const picker = <label className="workspace-picker">{files.length ? 'Add files' : 'Choose files'}
    <input type="file" multiple onChange={event => { add(Array.from(event.target.files ?? [])); event.target.value = '' }} />
  </label>
  return <section className={file ? 'file-desk' : 'intake'}>
    <FileDropSurface onFiles={add} />
    {!file ? <><h1>Your files</h1><div className="intake-drop">{picker}<p>Drop files here. They stay in your browser.</p></div></> : <>
      <header className="desk-heading"><h1>Your files</h1>{picker}</header>
      <div className="desk-body">
        <aside className="file-library"><h2>Files <span>{files.length}</span></h2>
          <ul aria-label="Selected files">{files.map((item, n) => {
            const type = fileFormat(item)
            return <li key={n} className={index === n ? 'current-file' : ''}>
              <button className="file-row" aria-pressed={index === n} onClick={() => { select(n); setTarget('docx') }}>
                <span className="file-glyph" aria-hidden="true">{type === 'other' ? 'FILE' : type.toUpperCase()}</span>
                <span><strong>{item.name}</strong><small>{formatSize(item.size)}</small></span>
              </button><button className="file-remove" aria-label={'Remove ' + item.name + ', file ' + (n + 1)} onClick={() => {
                select(Math.max(0, index - (n <= index ? 1 : 0)))
                onFiles(files.filter((_, position) => position !== n))
                if (files.length === 1) setConverting(false)
              }}>×</button></li>
          })}</ul>
        </aside>
        <section className="desk-panel" aria-label="Document actions">
          <div className="document-heading"><span className="file-glyph large" aria-hidden="true">{format === 'other' ? 'FILE' : format.toUpperCase()}</span>
            <div><h2>{file.name}</h2><p>{formatSize(file.size)}</p></div></div>
          <div className="operation-cards">
            <button disabled={!editable} aria-label="Edit" onClick={() => navigate('/edit')}>
              <ToolIcon name="organize" /><strong>Edit</strong><small>{format === 'pdf' ? 'Arrange pages and edit text' : editable ? 'Revise document text' : 'Requires PDF, DOCX or TXT'}</small><span aria-hidden="true">↗</span>
            </button>
            <button aria-label="PDF to…" aria-expanded={converting} onClick={() => setConverting(!converting)}>
              <ToolIcon name="convert" /><strong>PDF to…</strong><small>Convert file format</small><span aria-hidden="true">{converting ? '−' : '+'}</span>
            </button>
          </div>
          {converting && <div className="convert-panel" key={index + ':' + file.name}>
            {format === 'other' ? <p role="status">No conversion for this file type. Choose PDF, DOCX, TXT, PNG or JPEG.</p> : <>
              <label>Output format<select value={format === 'pdf' ? target : 'pdf'} onChange={e => setTarget(e.target.value as Operation)}>
                {format === 'pdf' ? <><option value="docx">Word document (.docx)</option><option value="png">Page image (.png)</option></> : <option value="pdf">PDF document (.pdf)</option>}
              </select></label>
              <Suspense fallback={<p role="status">Opening file…</p>}><FileOperation key={target + ':' + file.lastModified + ':' + file.size} file={file} operation={format === 'pdf' ? target : 'pdf'} /></Suspense>
            </>}
          </div>}
        </section></div></>}
  </section>
}
