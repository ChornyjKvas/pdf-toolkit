import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HashRouter, MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { pdfFile, syntheticPdf } from './pdfFixtures'

describe('frontend foundation', () => {
  it('collects files before offering actions and retains unsupported files', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><App /></MemoryRouter>)
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    await user.upload(screen.getByLabelText('Choose files'), new File(['abc'], 'other.xyz'))
    await user.click(screen.getByRole('button', { name: 'PDF to…' }))
    expect(screen.getByRole('status')).toHaveTextContent('No conversion for this file type')
    await user.click(screen.getByRole('button', { name: /Remove other.xyz/ }))
    expect(screen.queryByRole('button', { name: 'PDF to…' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Dependency licenses' })).toBeVisible()
  })
  it('opens the Delete Pages tool with an empty, disabled action', () => {
    render(<MemoryRouter initialEntries={['/delete-pdf']}><App /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'Delete Pages' })).toBeVisible()
    expect(screen.getByLabelText('Choose one PDF')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Delete pages' })).toBeDisabled()
    expect(screen.queryByText('Coming soon')).not.toBeInTheDocument()
  })

  it('shows a 404 for an unknown route', () => {
    render(<MemoryRouter initialEntries={['/missing']}><App /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Back to home' })).toHaveAttribute('href', '/')
  })

  it.each(['Merge PDF', 'Split PDF', 'Rotate PDF', 'Delete Pages', 'Organize PDF'])('passes the staged PDFs to %s', async name => {
    const user = userEvent.setup()
    render(<MemoryRouter><App /></MemoryRouter>)
    const bytes = await syntheticPdf([200, 300])
    await user.upload(screen.getByLabelText('Choose files'), [pdfFile('first.pdf', bytes), pdfFile('second.pdf', bytes)])
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.selectOptions(screen.getByLabelText('Working file'), '1')
    await user.click(screen.getByRole('button', { name: name === 'Merge PDF' ? 'Merge all 2 PDFs' : name }))
    expect(await screen.findByRole('heading', { name, level: 1 })).toBeVisible()
    expect(await screen.findByText('second.pdf')).toBeVisible()
    if (name === 'Merge PDF') expect(screen.getByText('first.pdf')).toBeVisible()
    expect(screen.getByRole('main')).toHaveFocus()
    await user.click(screen.getByRole('link', { name: /Your files/ }))
    expect(screen.getByRole('list', { name: 'Selected files' }).children).toHaveLength(2)
  })
  it.each([['/split-pdf', 'Split PDF'], ['/rotate-pdf', 'Rotate PDF'], ['/delete-pdf', 'Delete Pages'], ['/missing', 'Page not found']])('sets the browser title for %s', (path, title) => {
    render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
    expect(document.title).toBe(`${title} — PDF Toolkit`)
  })

  it('opens a static-hosting hash deep link without a server route', () => {
    window.location.hash = '#/split-pdf'
    render(<HashRouter><App /></HashRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'Split PDF' })).toBeVisible()
    window.location.hash = ''
  })
})
