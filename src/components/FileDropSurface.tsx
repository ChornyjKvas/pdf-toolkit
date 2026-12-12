import { useEffect, useState } from 'react'

export function FileDropSurface({ onFiles, label = 'Drop files anywhere' }: { onFiles: (files: File[]) => void; label?: string }) {
  const [over, setOver] = useState(false)
  useEffect(() => {
    let depth = 0
    const reset = () => { depth = 0; setOver(false) }
    const carriesFiles = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes('Files') || !!event.dataTransfer?.files.length
    const enter = (event: DragEvent) => {
      if (!carriesFiles(event)) return
      event.preventDefault()
      depth += 1
      setOver(true)
    }
    const hover = (event: DragEvent) => {
      if (!carriesFiles(event)) return
      event.preventDefault()
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
      setOver(true)
    }
    const leave = () => {
      depth = Math.max(0, depth - 1)
      if (!depth) reset()
    }
    const drop = (event: DragEvent) => {
      reset()
      if (!carriesFiles(event)) return
      event.preventDefault()
      const files = Array.from(event.dataTransfer?.files ?? [])
      if (files.length) onFiles(files)
    }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') reset() }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragover', hover)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    window.addEventListener('dragend', reset)
    window.addEventListener('blur', reset)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragover', hover)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
      window.removeEventListener('dragend', reset)
      window.removeEventListener('blur', reset)
      window.removeEventListener('keydown', escape)
    }
  }, [onFiles])
  return over ? <div className="drop-curtain" role="status">
    <div><span className="drop-sheet" aria-hidden="true">↓</span><strong>{label}</strong></div>
  </div> : null
}
