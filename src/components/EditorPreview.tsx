import { useEffect, useState } from 'react'
import { openPreview, type PreviewSession } from '../lib/preview/pdfPreview'
import type { EditorPage } from '../lib/pdf/editor'
import { PageThumbnail } from './PageThumbnail'

export function EditorPreview({ page }: { page: EditorPage }) {
  const [session, setSession] = useState<PreviewSession>()
  const [error, setError] = useState(false)
  const file = page.source
  useEffect(() => {
    const controller = new AbortController()
    void openPreview(file, controller.signal).then(result => {
      if (!controller.signal.aborted) setSession(result)
    }).catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [file])
  if (page.text !== undefined) return <div className="text-proof"><strong>Edited text</strong><p>{page.text}</p></div>
  if (error) return <p role="status">Preview unavailable. Page controls and export are still available.</p>
  return session ? <PageThumbnail key={page.number + '-' + page.rotation} session={session} id={page.number} rotation={page.rotation} large />
    : <p role="status">Opening preview…</p>
}
