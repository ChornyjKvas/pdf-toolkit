import { fileFormat, type Operation } from '../lib/fileFormat'
import { lazy, Suspense, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatSize } from '../lib/pdf/files'
import { getAvailableTools } from '../lib/tools'

const FileOperation = lazy(() => import('./FileOperation'))
type Props = { files: File[]; onFiles: (files: File[]) => void; onEdit: (path: string, files: File[]) => void }

export function HomePage({ files, onFiles, onEdit }: Props) {
  const [group, setGroup] = useState<'edit' | 'convert' | null>(null)
  const [operation, setOperation] = useState<Operation | null>(null)
  const [index, setIndex] = useState(0)
  const navigate = useNavigate()
  const file = files[index]
  const format = file && fileFormat(file)
  const pdfs = files.filter(item => fileFormat(item) === 'pdf')
  function changeFiles(next: File[]) {
    onFiles(next)
    setIndex(0)
    setOperation(null)
    setGroup(null)
  }
  function add(incoming: File[]) {
    if (incoming.length) changeFiles([...files, ...incoming])
  }
  return <section className="intake">
    <h1>Your files</h1>
    <div className="intake-drop" onDragOver={event => event.preventDefault()} onDrop={event => {
      event.preventDefault()
      add(Array.from(event.dataTransfer.files))
    }}>
      <label className="workspace-picker">{files.length ? 'Add more files' : 'Choose files'}
        <input type="file" multiple onChange={event => {
          add(Array.from(event.target.files ?? []))
          event.target.value = ''
        }} />
      </label>
      <p>Drop files here. They stay in your browser.</p>
    </div>
    {!!files.length && <>
      <ul className="intake-list" aria-label="Selected files">{files.map((item, i) => <li key={i}>
        <strong>{item.name}</strong><small>{formatSize(item.size)}</small>
        <button type="button" aria-label={`Remove ${item.name}, file ${i+1}`} onClick={() => changeFiles(files.filter((_, n) => n !== i))}>Remove</button>
      </li>)}</ul>
      <h2>Choose an operation</h2>
      <div className="intake-actions">{(['edit','convert'] as const).map(value =>
        <button key={value} aria-pressed={group === value} onClick={() => { setGroup(value); setOperation(null) }}>
          {value === 'edit' ? 'Edit' : 'PDF to…'}
        </button>)}</div>
      {group && <div className="workspace-panel intake-options">
        {files.length > 1 && <label>Working file<select value={index} onChange={event => { setIndex(Number(event.target.value)); setOperation(null) }}>
          {files.map((item, i) => <option value={i} key={i}>{i+1}. {item.name}</option>)}
        </select></label>}
        <div className="intake-actions">
          {group === 'edit' && <>
            {getAvailableTools().filter(tool => tool.id === 'merge' ? pdfs.length >= 2 : format === 'pdf').map(tool =>
              <button key={tool.id} onClick={() => { onEdit(tool.path, tool.id === 'merge' ? pdfs : [file]); navigate(tool.path) }}>
                {tool.id === 'merge' ? `Merge all ${pdfs.length} PDFs` : tool.name}
              </button>)}
            {(format === 'pdf' || format === 'txt' || format === 'docx') && <button aria-pressed={operation === 'text'} onClick={() => setOperation('text')}>Edit text</button>}
          </>}
          {group === 'convert' && (format === 'pdf' ? <>
            <button aria-pressed={operation === 'docx'} onClick={() => setOperation('docx')}>PDF to Word (.docx)</button>
            <button aria-pressed={operation === 'png'} onClick={() => setOperation('png')}>PDF to PNG</button>
          </> : format !== 'other' && <button aria-pressed={operation === 'pdf'} onClick={() => setOperation('pdf')}>{format.toUpperCase()} to PDF</button>)}
        </div>
        {((group === 'edit' && !['pdf','docx','txt'].includes(format) && pdfs.length < 2) || (group === 'convert' && format === 'other')) &&
          <p role="status">No {group === 'edit' ? 'editor' : 'conversion'} for this file type. Supported formats are PDF, DOCX, TXT, PNG and JPEG.</p>}
        {operation && <Suspense fallback={<p role="status">Opening file…</p>}><FileOperation key={index + operation} file={file} operation={operation} /></Suspense>}
      </div>}
    </>}
  </section>
}
