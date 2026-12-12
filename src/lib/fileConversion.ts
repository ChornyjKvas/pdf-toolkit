import { strToU8, strFromU8, zipSync, unzipSync } from 'fflate'
import { PDFDocument } from 'pdf-lib'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl
const wordNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export function wordDocument(text: string) {
  // XML 1.0 excludes these control characters from document text.
  // eslint-disable-next-line no-control-regex
  const escape = (line: string) => line.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replaceAll('&', '&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const paragraphs = text.split(/\r?\n/).map(line => '<w:p><w:r><w:t xml:space="preserve">' + escape(line) + '</w:t></w:r></w:p>').join('')
  const entries = {
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': strToU8('<w:document xmlns:w="'+wordNS+'"><w:body>'+paragraphs+'<w:sectPr/></w:body></w:document>')
  }
  return new Blob([new Uint8Array(zipSync(entries))], { type: docxType })
}

export function wordText(bytes: Uint8Array) {
  const path = 'word/document.xml'
  const entry = unzipSync(bytes, { filter: item => {
    if (item.name !== path) return false
    if (item.originalSize > 16 * 1024 * 1024) throw Error('This Word document is too large to extract.')
    return true
  } })[path]
  if (!entry) throw Error('This file has no Word document body.')
  const xml = new DOMParser().parseFromString(strFromU8(entry), 'application/xml')
  if (xml.querySelector('parsererror')) throw Error('Could not read the Word document.')
  return Array.from(xml.getElementsByTagNameNS(wordNS, 'p'), p =>
    Array.from(p.getElementsByTagNameNS(wordNS, '*'), node => {
      if (node.localName === 't') return node.textContent
      if (node.localName === 'tab') return '\t'
      if (node.localName === 'br') return '\n'
      return ''
    }).join('')
  ).join('\n')
}

export async function readPdf(file: File, signal: AbortSignal) {
  const asset = (dir: string) => new URL('pdfjs/' + dir + '/', document.baseURI).href
  const data = await file.arrayBuffer()
  signal.throwIfAborted()
  const task = getDocument({ data, cMapUrl: asset('cmaps'), cMapPacked: true, standardFontDataUrl: asset('standard_fonts'), wasmUrl: asset('wasm'), iccUrl: asset('iccs') })
  const cancel = () => { void task.destroy().catch(() => {}) }
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const doc = await task.promise
    return { doc, close: async () => { signal.removeEventListener('abort', cancel); await task.destroy() } }
  } catch (error) {
    signal.removeEventListener('abort', cancel)
    await task.destroy()
    throw error
  }
}

export async function extractPdfText(file: File, signal: AbortSignal, pageNumber?: number) {
  const { doc, close } = await readPdf(file, signal)
  try {
    const pages = []
    for (let i = pageNumber ?? 1; i <= (pageNumber ?? doc.numPages); i++) {
      signal.throwIfAborted()
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      pages.push(content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trimEnd())
      page.cleanup()
    }
    return pages.join('\n\n')
  } finally { await close() }
}

export async function pagePng(file: File, number: number, signal: AbortSignal) {
  const { doc, close } = await readPdf(file, signal)
  const canvas = document.createElement('canvas')
  try {
    if (!Number.isInteger(number) || number < 1 || number > doc.numPages) throw Error('Enter a page from 1 to ' + doc.numPages + '.')
    const page = await doc.getPage(number)
    const size = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(1.5, 3600 / Math.max(size.width, size.height)) })
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    await page.render({ canvas, viewport, background: 'white' }).promise
    return await new Promise<Blob>((resolve,reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('PNG export failed.')), 'image/png'))
  } finally { canvas.width = canvas.height = 0; await close() }
}

export async function imagePdf(file: File, png: boolean) {
  const doc = await PDFDocument.create()
  const bytes = await file.arrayBuffer()
  const image = png ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
  doc.addPage([image.width,image.height]).drawImage(image, { x: 0, y: 0, width: image.width, height: image.height })
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' })
}

export async function textPdf(text: string) {
  const doc = await PDFDocument.create()
  const { default: fontkit } = await import('@pdf-lib/fontkit')
  doc.registerFontkit(fontkit)
  const response = await fetch(new URL('pdfjs/standard_fonts/LiberationSans-Regular.ttf', document.baseURI))
  if (!response.ok) throw Error('The local PDF font could not be loaded.')
  const font = await doc.embedFont(await response.arrayBuffer(), { subset: true })
  const supported = new Set(font.getCharacterSet())
  let page = doc.addPage([595,842])
  let y = 790
  function writeLine(line: string) {
    if (y < 48) { page = doc.addPage([595,842]); y = 790 }
    page.drawText(line, { x: 48, y, font, size: 12 })
    y -= 17
  }
  for (const paragraph of text.replaceAll('\t','    ').split(/\r?\n/)) {
    let line = '', width = 0
    for (const token of paragraph.match(/\S+| +/gu) ?? []) {
      if (line && token.trim() && width + font.widthOfTextAtSize(token, 12) > 499) {
        writeLine(line.trimEnd())
        line = ''
        width = 0
      }
      for (const char of token) {
        if (!supported.has(char.codePointAt(0)!)) throw Error('The PDF export font cannot display “' + char + '”.')
        const advance = font.widthOfTextAtSize(char, 12)
        if (width + advance > 499) {
          writeLine(line)
          line = ''
          width = 0
        }
        line += char
        width += advance
      }
    }
    writeLine(line)
  }
  return new Blob([new Uint8Array(await doc.save())], { type: 'application/pdf' })
}
