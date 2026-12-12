import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { PDFDocument } from 'pdf-lib'
import { expect, it, vi } from 'vitest'
import App from '../App'
import { pdfFile, syntheticPdf } from './pdfFixtures'

vi.mock('../lib/preview/pdfPreview', () => ({
  openPreview: async () => ({ render: async () => {}, destroy: async () => {} }),
}))
vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }))

it('shows a viewport drop target for files, survives nested enters and accepts a drop outside the field', async () => {
  render(<MemoryRouter><App /></MemoryRouter>)
  const transfer = { types: ['Files'], files: [pdfFile('drop.pdf', await syntheticPdf([200]))] }
  fireEvent.dragEnter(document.body, { dataTransfer: { types: ['text/plain'], files: [] } })
  expect(screen.queryByText('Drop files anywhere')).toBeNull()
  fireEvent.dragEnter(document.body, { dataTransfer: transfer })
  fireEvent.dragEnter(screen.getByRole('main'), { dataTransfer: transfer })
  fireEvent.dragLeave(screen.getByRole('main'), { dataTransfer: transfer })
  expect(screen.getByText('Drop files anywhere')).toBeVisible()
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.queryByText('Drop files anywhere')).toBeNull()
  fireEvent.dragEnter(document.body, { dataTransfer: transfer })
  fireEvent.drop(screen.getByRole('banner'), { dataTransfer: transfer })
  expect(screen.queryByText('Drop files anywhere')).toBeNull()
  expect(screen.getByRole('list', { name: 'Selected files' }).children).toHaveLength(1)
})

it('combines documents, moves and rotates pages, undoes removal and splits the edited order', async () => {
  const blobs: Blob[] = []
  const revoke = vi.fn()
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL(blob: Blob) { blobs.push(blob); return 'blob:studio-' + blobs.length }
    static revokeObjectURL = revoke
  })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  async function geometry(blob: Blob) {
    const bytes = await new Promise<ArrayBuffer>(resolve => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as ArrayBuffer)
      reader.readAsArrayBuffer(blob)
    })
    return (await PDFDocument.load(bytes)).getPages().map(p => [p.getWidth(), p.getRotation().angle])
  }
  try {
    const user = userEvent.setup()
    const button = (name: string) => screen.getByRole('button', { name })
    render(<MemoryRouter><App /></MemoryRouter>)
    await user.upload(screen.getByLabelText('Choose files'), [
      pdfFile('book.pdf', await syntheticPdf([200, 300])), pdfFile('insert.pdf', await syntheticPdf([440])),
    ])
    await user.click(button('Edit'))
    await waitFor(() => expect(button('Insert PDF')).toBeEnabled())
    await user.click(button('Insert PDF'))
    await user.click(button('Append PDF'))
    await waitFor(() => expect(screen.getByLabelText('Current page')).toHaveValue('2'))
    await user.click(button('Pages'))
    await user.click(button('Move earlier'))
    await user.click(button('Rotate right'))
    await user.click(button('Remove page'))
    await user.click(button('Undo'))
    await user.click(button('Export PDF'))
    expect(await screen.findByRole('link', {name:'Download book-edited.pdf'})).toHaveAttribute('download', 'book-edited.pdf')
    expect(click).toHaveBeenCalledOnce()
    expect(await geometry(blobs[0])).toEqual([[200,0], [440,90], [300,0]])
    await user.click(button('Page ranges'))
    await user.type(screen.getByLabelText('Page numbers'), '2,1')
    expect(revoke).toHaveBeenCalledWith('blob:studio-1')
    await user.click(button('Split into separate PDFs'))
    expect(await screen.findByRole('link', {name:'Download book-pages-2.pdf'})).toBeVisible()
    expect(await geometry(blobs[1])).toEqual([[440,90]])
    expect(await geometry(blobs[2])).toEqual([[200,0]])
    await user.click(button('Extract to one PDF'))
    await screen.findByRole('link', {name:'Download book-extracted.pdf'})
    expect(await geometry(blobs[3])).toEqual([[440,90],[200,0]])
    await user.click(button('Remove range'))
    await user.click(button('Export PDF'))
    await screen.findByRole('link', {name:'Download book-edited.pdf'})
    expect(await geometry(blobs[4])).toEqual([[300,0]])
    await user.click(screen.getByRole('link', {name:'← Your files'}))
    await user.click(button('Edit'))
    expect(await screen.findByText('Page 1 of 1')).toBeVisible()
  } finally { click.mockRestore(); vi.unstubAllGlobals() }
})
