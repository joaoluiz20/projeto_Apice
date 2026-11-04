import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from 'pdf-lib'

export type ReportBlock =
  | { kind: 'table'; title: string; headers: string[]; rows: string[][]; widths: number[] }
  | { kind: 'list'; title: string; items: string[] }
  | { kind: 'text'; title: string; text: string; highlight?: boolean }

export type ReportData = {
  agency: string
  leadName: string
  category: string
  location: string
  date: string
  blocks: ReportBlock[]
}

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN = 50
const CONTENT_W = PAGE_W - MARGIN * 2
const TOP = PAGE_H - 60
const BOTTOM = 60

const INK = rgb(0.12, 0.16, 0.22)
const GRAY = rgb(0.42, 0.45, 0.5)
const BORDER = rgb(0.82, 0.835, 0.859)
const SOFT = rgb(0.953, 0.957, 0.965)
const HIGHLIGHT_BG = rgb(0.937, 0.965, 1)
const ACCENT = rgb(0.145, 0.388, 0.922)

function clean(value: unknown): string {
  return String(value ?? '')
    .replace(/\t/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF\u2013\u2014\u2018\u2019\u201C\u201D\u2022\u2026\u20AC\n]/g, '')
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = []
  for (const paragraph of clean(text).split('\n')) {
    const words = paragraph.split(' ').filter((w) => w.length > 0)
    if (words.length === 0) {
      out.push('')
      continue
    }
    let line = ''
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !line) {
        line = candidate
      } else {
        out.push(line)
        line = word
      }
    }
    if (line) out.push(line)
  }
  return out
}

class Writer {
  page!: PDFPage
  y = TOP

  constructor(
    private doc: PDFDocument,
    private regular: PDFFont,
    private bold: PDFFont,
    private agency: string,
    private leadName: string
  ) {}

  newPage() {
    this.page = this.doc.addPage([PAGE_W, PAGE_H])
    this.y = TOP
    this.page.drawText(clean(`${this.leadName} · ${this.agency}`), {
      x: MARGIN,
      y: PAGE_H - 35,
      size: 8,
      font: this.regular,
      color: GRAY,
    })
    this.page.drawLine({
      start: { x: MARGIN, y: PAGE_H - 42 },
      end: { x: PAGE_W - MARGIN, y: PAGE_H - 42 },
      thickness: 0.5,
      color: BORDER,
    })
  }

  ensure(height: number) {
    if (this.y - height < BOTTOM) this.newPage()
  }

  paragraph(text: string, size = 10, font = this.regular, color = INK, lineHeight = size * 1.45) {
    for (const line of wrap(text, font, size, CONTENT_W)) {
      this.ensure(lineHeight)
      if (line) {
        this.page.drawText(line, { x: MARGIN, y: this.y - size, size, font, color })
      }
      this.y -= lineHeight
    }
  }

  section(title: string) {
    this.ensure(60)
    this.y -= 14
    this.page.drawText(clean(title.toUpperCase()), {
      x: MARGIN,
      y: this.y - 12,
      size: 12,
      font: this.bold,
      color: INK,
    })
    this.y -= 18
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: PAGE_W - MARGIN, y: this.y },
      thickness: 1.5,
      color: INK,
    })
    this.y -= 10
  }

  table(headers: string[], rows: string[][], widths: number[]) {
    const size = 9
    const lh = 12
    const pad = 5
    const totalW = widths.reduce((a, b) => a + b, 0)
    const scale = CONTENT_W / totalW
    const colW = widths.map((w) => w * scale)

    const drawRow = (cells: string[], isHeader: boolean) => {
      const font = isHeader ? this.bold : this.regular
      const cellLines = cells.map((c, i) => wrap(c, font, size, colW[i] - pad * 2))
      const lines = Math.max(1, ...cellLines.map((l) => l.length))
      const rowH = lines * lh + pad * 2
      this.ensure(rowH)
      let x = MARGIN
      cellLines.forEach((cl, i) => {
        if (isHeader) {
          this.page.drawRectangle({ x, y: this.y - rowH, width: colW[i], height: rowH, color: SOFT })
        }
        this.page.drawRectangle({
          x,
          y: this.y - rowH,
          width: colW[i],
          height: rowH,
          borderColor: BORDER,
          borderWidth: 0.5,
        })
        cl.forEach((line, n) => {
          this.page.drawText(line, {
            x: x + pad,
            y: this.y - pad - size - n * lh,
            size,
            font,
            color: INK,
          })
        })
        x += colW[i]
      })
      this.y -= rowH
    }

    drawRow(headers, true)
    rows.forEach((r) => drawRow(r, false))
    this.y -= 6
  }

  box(text: string) {
    const size = 10
    const lh = 14.5
    const lines = wrap(text, this.regular, size, CONTENT_W - 24)
    this.ensure(Math.min(lines.length * lh + 16, 200))
    let remaining = lines
    while (remaining.length) {
      const fit = Math.max(1, Math.floor((this.y - BOTTOM - 16) / lh))
      const chunk = remaining.slice(0, fit)
      remaining = remaining.slice(fit)
      const chunkH = chunk.length * lh + 16
      this.page.drawRectangle({
        x: MARGIN,
        y: this.y - chunkH,
        width: CONTENT_W,
        height: chunkH,
        color: HIGHLIGHT_BG,
      })
      this.page.drawRectangle({ x: MARGIN, y: this.y - chunkH, width: 3, height: chunkH, color: ACCENT })
      chunk.forEach((line, i) => {
        this.page.drawText(line, {
          x: MARGIN + 14,
          y: this.y - 8 - size - i * lh,
          size,
          font: this.regular,
          color: INK,
        })
      })
      this.y -= chunkH + 6
      if (remaining.length) this.newPage()
    }
  }

  bullets(items: string[]) {
    if (items.length === 0) {
      this.paragraph('Nenhum item identificado.', 10, this.regular, GRAY)
      return
    }
    for (const item of items) {
      const lines = wrap(item, this.regular, 10, CONTENT_W - 14)
      lines.forEach((line, i) => {
        this.ensure(15)
        if (i === 0) {
          this.page.drawText('•', { x: MARGIN, y: this.y - 10, size: 10, font: this.regular, color: ACCENT })
        }
        this.page.drawText(line, { x: MARGIN + 14, y: this.y - 10, size: 10, font: this.regular, color: INK })
        this.y -= 14.5
      })
      this.y -= 3
    }
  }
}

function drawCover(doc: PDFDocument, regular: PDFFont, bold: PDFFont, data: ReportData, page: PDFPage) {
  const center = (text: string, y: number, size: number, font: PDFFont, color = INK) => {
    const clean_ = clean(text)
    const w = font.widthOfTextAtSize(clean_, size)
    page.drawText(clean_, { x: (PAGE_W - w) / 2, y, size, font, color })
  }
  center('DIAGNÓSTICO DIGITAL', PAGE_H - 260, 13, bold, GRAY)
  center(data.leadName, PAGE_H - 300, 28, bold)
  center(data.category, PAGE_H - 335, 13, regular, GRAY)
  center(data.location, PAGE_H - 355, 13, regular, GRAY)
  center(`Data: ${data.date}`, PAGE_H - 395, 11, regular, GRAY)
  center(data.agency, 120, 14, bold)
}

export async function buildReportPdf(data: ReportData): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.setTitle(clean(`Diagnóstico Digital - ${data.leadName}`))
  doc.setAuthor(clean(data.agency))
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)

  const cover = doc.addPage([PAGE_W, PAGE_H])
  drawCover(doc, regular, bold, data, cover)

  const w = new Writer(doc, regular, bold, data.agency, data.leadName)
  w.newPage()

  for (const block of data.blocks) {
    w.section(block.title)
    if (block.kind === 'table') w.table(block.headers, block.rows, block.widths)
    else if (block.kind === 'list') w.bullets(block.items)
    else if (block.highlight) w.box(block.text)
    else w.paragraph(block.text)
  }

  const total = doc.getPageCount()
  doc.getPages().forEach((p, i) => {
    if (i === 0) return
    p.drawText(clean(`${data.agency} · Diagnóstico Digital`), {
      x: MARGIN,
      y: 30,
      size: 8,
      font: regular,
      color: GRAY,
    })
    const label = `Página ${i} de ${total - 1}`
    p.drawText(label, {
      x: PAGE_W - MARGIN - regular.widthOfTextAtSize(label, 8),
      y: 30,
      size: 8,
      font: regular,
      color: GRAY,
    })
  })

  return doc.save()
}
