import { Route, Routes } from 'react-router-dom'
import { lazy, Suspense, useState } from 'react'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { MergePage } from './pages/MergePage'
import { SplitPage } from './pages/SplitPage'
import { RotatePage } from './pages/RotatePage'
import { DeletePagesPage } from './pages/DeletePagesPage'
const OrganizerPage = lazy(() => import('./pages/OrganizerPage'))

export default function App() {
  const [files, setFiles] = useState<File[]>([])
  const [selection, setSelection] = useState<{ path: string; files: File[] }>()
  const selected = (path: string) => selection?.path === path ? selection.files : undefined
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage files={files} onFiles={next => { setFiles(next); setSelection(undefined) }} onEdit={(path, picked) => setSelection({path, files: picked})} />} />
        <Route path="/merge-pdf" element={<MergePage initialFiles={selected('/merge-pdf')} />} />
        <Route path="/split-pdf" element={<SplitPage initialFiles={selected('/split-pdf')} />} />
        <Route path="/rotate-pdf" element={<RotatePage initialFiles={selected('/rotate-pdf')} />} />
        <Route path="/delete-pdf" element={<DeletePagesPage initialFiles={selected('/delete-pdf')} />} />
        <Route path="/organize-pdf" element={<Suspense fallback={<p role="status">Loading organizer…</p>}><OrganizerPage initialFiles={selected('/organize-pdf')} /></Suspense>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  )
}
