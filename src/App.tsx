import { Route, Routes } from 'react-router-dom'
import { lazy, Suspense, useState } from 'react'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { NotFoundPage } from './pages/NotFoundPage'
import { MergePage } from './pages/MergePage'
import { SplitPage } from './pages/SplitPage'
import { RotatePage } from './pages/RotatePage'
import { DeletePagesPage } from './pages/DeletePagesPage'
import type { EditorDraft } from './lib/pdf/editor'
const OrganizerPage = lazy(() => import('./pages/OrganizerPage'))
const DocumentEditor = lazy(() => import('./pages/DocumentEditor'))

export default function App() {
  const [files, setFiles] = useState<File[]>([])
  const [index, select] = useState(0)
  const [drafts] = useState(() => new WeakMap<File, EditorDraft>())
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage files={files} onFiles={setFiles} index={index} select={select} />} />
        <Route path="/edit" element={<Suspense fallback={<p role="status">Opening editor…</p>}><DocumentEditor file={files[index]} files={files} drafts={drafts} /></Suspense>} />
        <Route path="/merge-pdf" element={<MergePage />} />
        <Route path="/split-pdf" element={<SplitPage />} />
        <Route path="/rotate-pdf" element={<RotatePage />} />
        <Route path="/delete-pdf" element={<DeletePagesPage />} />
        <Route path="/organize-pdf" element={<Suspense fallback={<p role="status">Loading organizer…</p>}><OrganizerPage /></Suspense>} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Layout>
  )
}
