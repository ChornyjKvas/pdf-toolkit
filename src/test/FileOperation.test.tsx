import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import App from '../App'

vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }))

it('edits a staged text file, exports it and invalidates the download on the next change', async () => {
  const { readFile } = await import('node:fs/promises')
  const font = await readFile('node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf')
  const revoke = vi.fn()
  vi.stubGlobal('fetch', vi.fn(async () => new Response(font)))
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = vi.fn(() => 'blob:test-export')
    static revokeObjectURL = revoke
  })
  try {
    const user = userEvent.setup()
    const source = new File(['First draft'], 'notes.txt', { type: 'text/plain' })
    Object.defineProperty(source, 'text', { value: async () => 'First draft' })
    render(<MemoryRouter><App /></MemoryRouter>)
    await user.upload(screen.getByLabelText('Choose files'), source)
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.click(screen.getByRole('button', { name: 'Edit text' }))
    const editor = await screen.findByLabelText('Document text')
    expect(editor).toHaveValue('First draft')
    await user.type(editor, ' updated')
    await user.click(screen.getByRole('button', { name: 'Create PDF' }))
    expect(await screen.findByRole('link', { name: 'Download notes-edited.pdf' })).toHaveAttribute('download', 'notes-edited.pdf')
    await user.type(editor, '!')
    expect(screen.queryByRole('link', { name: /Download/ })).toBeNull()
    expect(revoke).toHaveBeenCalledWith('blob:test-export')
  } finally { vi.unstubAllGlobals() }
})
