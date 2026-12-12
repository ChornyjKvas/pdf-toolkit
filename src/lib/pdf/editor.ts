import type { PDFDocument } from 'pdf-lib'
import { loadPdf } from './merge'
import { textPdf } from '../fileConversion'

export type EditorPage = { source: File; number: number; rotation: number; text?: string }
export type EditorDraft = { pages: EditorPage[]; index: number }
export function pagesFromFile(source: File, count: number): EditorPage[] {
  return Array.from({ length: count }, (_, i) => ({ source, number: i + 1, rotation: 0 }))
}

/** Copy each source's pages together so shared fonts and images are reused. */
export async function exportPages(pages: readonly EditorPage[]) {
  if (!pages.length) throw Error('Keep at least one page before exporting.')
  const { PDFDocument, degrees } = await import('pdf-lib')
  const output = await PDFDocument.create()
  const originals = new Map<File, EditorPage[]>()
  for (const page of pages) {
    if (page.text !== undefined) continue
    const group = originals.get(page.source)
    if (group) group.push(page)
    else originals.set(page.source, [page])
  }
  type CopiedPage = ReturnType<PDFDocument['getPage']>
  const copies = new Map<EditorPage, CopiedPage>()
  for (const [file, group] of originals) {
    const source = await loadPdf(new Uint8Array(await file.arrayBuffer()))
    // pdf-lib reuses object references within a copy call. Copy repeated
    // occurrences separately so each can have its own rotation.
    const batches: EditorPage[][] = []
    const seen = new Map<number, number>()
    for (const page of group) {
      const occurrence = seen.get(page.number) ?? 0
      seen.set(page.number, occurrence + 1)
      ;(batches[occurrence] ??= []).push(page)
    }
    for (const batch of batches) {
      const copied = await output.copyPages(source, batch.map(page => page.number - 1))
      batch.forEach((page, index) => copies.set(page, copied[index]))
    }
  }
  for (const page of pages) {
    let mapped: CopiedPage[]
    if (page.text === undefined) mapped = [copies.get(page)!]
    else {
      const replacement = await PDFDocument.load(await (await textPdf(page.text)).arrayBuffer())
      mapped = await output.copyPages(replacement, replacement.getPageIndices())
    }
    for (const copy of mapped) {
      copy.setRotation(degrees((copy.getRotation().angle + page.rotation + 360) % 360))
      output.addPage(copy)
    }
  }
  return new Uint8Array(await output.save())
}
