/// <reference types="node" />
import { describe, expect, it, vi } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { readFile } from 'node:fs/promises'
import { wordDocument, wordText, imagePdf, textPdf } from './fileConversion'

vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: vi.fn() }))

async function bytes(blob: Blob) {
  return new Uint8Array(await new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = reject
    reader.readAsArrayBuffer(blob)
  }))
}

describe('local file conversion', () => {
  it('round-trips Unicode paragraphs and XML punctuation through DOCX', async () => {
    const value = 'A&B <C>\nPříloha Ж'
    expect(wordText(await bytes(wordDocument(value)))).toBe(value)
  })

  it('exports edited Unicode text across multiple PDF pages', async () => {
    const font = await readFile('node_modules/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf')
    vi.stubGlobal('fetch', vi.fn(async () => new Response(font)))
    try {
      const result = await textPdf('Řádek Ж\n'.repeat(65))
      expect((await PDFDocument.load(await bytes(result))).getPageCount()).toBe(2)
    } finally { vi.unstubAllGlobals() }
  })

  it('embeds a PNG into a PDF with the image dimensions', async () => {
    const data = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')
    const file = new File([new Uint8Array(data)], 'pixel.png')
    Object.defineProperty(file, 'arrayBuffer', { value: async () => new Uint8Array(data).buffer })
    const doc = await PDFDocument.load(await bytes(await imagePdf(file,true)))
    expect(doc.getPage(0).getSize()).toEqual({width:1,height:1})
  })
})
