import { createCanvas } from '@napi-rs/canvas'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { createWorker } from 'tesseract.js'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const englishDataDirectory = path.join(path.dirname(require.resolve('@tesseract.js-data/eng')), '4.0.0_best_int')
const ocrCacheDirectory = path.resolve(process.cwd(), 'server/data/tesseract-cache')
fs.mkdirSync(ocrCacheDirectory, { recursive: true })

export async function extractPdf(buffer: Buffer): Promise<{ text: string; pages: number; usedOcr: boolean }> {
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: true })
  let document: Awaited<typeof loadingTask.promise> | undefined
  try {
    document = await loadingTask.promise
  } catch (error) {
    const message = error instanceof Error ? error.message : 'PDF could not be read.'
    if (/password|encrypted/i.test(message)) {
      throw new Error('This PDF is password-protected. Remove its password and upload it again.')
    }
    throw new Error('This PDF appears damaged, password-protected, or unsupported. Try exporting a fresh, unlocked PDF copy.')
  }

  const pages = document.numPages
  const extractedPages: string[] = []
  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      extractedPages.push(content.items.map((item) => 'str' in item ? item.str : '').filter(Boolean).join(' '))
    }
    const text = extractedPages.join('\n\n').replace(/\u0000/g, '').trim()
    if (text.replace(/\s/g, '').length > 40) {
      await loadingTask.destroy()
      return { text, pages, usedOcr: false }
    }

    const worker = await createWorker('eng', 1, {
      langPath: englishDataDirectory,
      cachePath: ocrCacheDirectory,
      gzip: true,
      errorHandler: (error) => console.error('Textbook OCR worker failed:', error),
    })
    const pagesToRead = Math.min(pages, 30)
    const ocrPages: string[] = []
    try {
      for (let pageNumber = 1; pageNumber <= pagesToRead; pageNumber += 1) {
        const page = await document.getPage(pageNumber)
        const viewport = page.getViewport({ scale: 1.5 })
        const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
        const context = canvas.getContext('2d')
        await page.render({ canvas: canvas as never, canvasContext: context as never, viewport }).promise
        const result = await worker.recognize(canvas.toBuffer('image/png'))
        if (result.data.text.trim()) ocrPages.push(result.data.text.trim())
      }
    } finally {
      await worker.terminate()
    }
    const ocrText = ocrPages.join('\n\n').trim()
    if (ocrText.replace(/\s/g, '').length < 30) {
      throw new Error('We could not find readable text in this PDF, even after OCR. Check the scan quality and try a clearer copy.')
    }
    await loadingTask.destroy()
    return { text: ocrText, pages, usedOcr: true }
  } catch (error) {
    await loadingTask.destroy()
    if (error instanceof Error && error.message.includes('could not find readable text')) throw error
    throw new Error('The PDF has no extractable text and OCR could not process it. Try a searchable PDF or a clearer scan.')
  }
}
