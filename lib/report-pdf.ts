import { readFileSync } from 'fs'
import path from 'path'
import { PDFDocument, PDFFont, PDFImage, PDFPage, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'

// ---------- Tipos de entrada (dados estruturados) ----------

export type Metric = { value: string; label: string; source?: string }
export type Column = { headers: string[]; rows: string[][]; widths?: number[] }

export type Block =
  | { type: 'label'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'highlight'; text: string }
  | { type: 'metrics'; items: Metric[] }
  | { type: 'bullets'; items: string[] }
  | { type: 'numbered'; items: string[] }
  | { type: 'table'; table: Column }
  | { type: 'images'; items: { url: string; caption: string }[] }
  | { type: 'sources'; text: string }

export type Section = {
  number: string // ex.: "01"
  title: string // caixa alta
  subtitle?: string // itálico, minúsculas
  blocks: Block[]
}

export type ReportDocument = {
  brand: string // ex.: "Bastidores"
  footerLabel: string // ex.: "Diagnóstico NO Detalhe Studio Car"
  cover: {
    kicker: string // rótulo pequeno do topo
    title: string // título grande
    subtitle: string // ex.: "RAIO-X do seu negócio"
    business: string // nome do negócio
    intro: string // frase de apresentação
    groups: { label: string; text: string }[] // blocos "O QUE OLHAMOS", "COMO LER", "DATA"
    credit: string // "Feito por"
    site: string
    slogan: string
  }
  sections: Section[]
  onePagePerSection?: boolean // padrão true: capa + 1 página por seção
}

// ---------- Design (medido no PDF de referência) ----------

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN = 43
const CONTENT_W = PAGE_W - MARGIN * 2
const TOP = 96
const BOTTOM = 70

const C = {
  bg: rgb(0.969, 0.945, 0.898), // #F7F1E5 fundo creme
  ink: rgb(0.125, 0.106, 0.086), // #201B16 texto
  muted: rgb(0.541, 0.514, 0.451), // #8A8073 texto secundário
  rule: rgb(0.812, 0.773, 0.698), // #CFC5B2 linhas e círculos
  yellow: rgb(1, 0.839, 0.29), // #FFD64A destaque
}

// Cor do cabeçalho da tabela: NÃO medida no PDF de referência. Fica sem fundo até confirmar.
const TABLE_HEAD_FILL: ReturnType<typeof rgb> | undefined = undefined

const FONT_DIR = path.join(process.cwd(), 'lib', 'fonts')
const FONT_FILES = {
  title: 'ArchivoBlack-Regular.ttf',
  body: 'Inter-Regular.ttf',
  bodyBold: 'Inter-Bold.ttf',
  bodyItalic: 'Inter-Italic.ttf',
  hand: 'Caveat-Bold.ttf',
} as const

// Remove apenas caracteres que a fonte não consegue desenhar (controle e emojis).
function clean(value: unknown): string {
  return String(value ?? '')
    .replace(/\r/g, '')
    .replace(/\t/g, ' ')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, '')
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = []
  for (const paragraph of clean(text).split('\n')) {
    const words = paragraph.split(' ').filter(Boolean)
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

// Retângulo com cantos arredondados, em coordenadas de topo (y cresce para baixo).
function roundedPath(w: number, h: number, r: number): string {
  const k = 0.5523 * r
  return [
    `M ${r} 0`,
    `L ${w - r} 0`,
    `C ${w - r + k} 0 ${w} ${r - k} ${w} ${r}`,
    `L ${w} ${h - r}`,
    `C ${w} ${h - r + k} ${w - r + k} ${h} ${w - r} ${h}`,
    `L ${r} ${h}`,
    `C ${r - k} ${h} 0 ${h - r + k} 0 ${h - r}`,
    `L 0 ${r}`,
    `C 0 ${r - k} ${r - k} 0 ${r} 0`,
    'Z',
  ].join(' ')
}

type Fonts = Record<keyof typeof FONT_FILES, PDFFont>

// Disparado quando uma seção não cabe na sua única página.
class PageFull extends Error {}

class Writer {
  onePage = false // true: cada seção ocupa exatamente uma página
  page!: PDFPage
  y = TOP // topo da próxima linha, medido a partir do topo da página
  pages: PDFPage[] = []

  constructor(
    private doc: PDFDocument,
    private f: Fonts,
  ) {}

  newPage(sectionTitle?: string) {
    this.page = this.doc.addPage([PAGE_W, PAGE_H])
    this.pages.push(this.page)
    this.page.drawRectangle({ x: 0, y: 0, width: PAGE_W, height: PAGE_H, color: C.bg })
    this.y = TOP
    if (sectionTitle) {
      this.text(clean(sectionTitle.toUpperCase()), MARGIN, 40, 8, this.f.bodyBold, C.muted)
    }
  }

  // y em topo; desenha com a linha de base ajustada ao tamanho da fonte
  text(s: string, x: number, top: number, size: number, font: PDFFont, color = C.ink) {
    this.page.drawText(clean(s), { x, y: PAGE_H - top - size, size, font, color })
  }

  ensure(height: number, sectionTitle?: string) {
    if (this.y + height > PAGE_H - BOTTOM) this.overflow(sectionTitle)
  }

  overflow(sectionTitle?: string) {
    if (this.onePage) throw new PageFull()
    this.newPage(sectionTitle)
  }

  paragraph(s: string, size = 10, font?: PDFFont, color = C.ink, lineH = size * 1.5, sectionTitle?: string) {
    const fnt = font ?? this.f.body
    for (const line of wrap(s, fnt, size, CONTENT_W)) {
      this.ensure(lineH, sectionTitle)
      if (line) this.text(line, MARGIN, this.y, size, fnt, color)
      this.y += lineH
    }
    this.y += 4
  }

  label(s: string, sectionTitle?: string) {
    this.ensure(22, sectionTitle)
    this.text(clean(s.toUpperCase()), MARGIN, this.y, 8.5, this.f.bodyBold, C.muted)
    this.y += 15
  }

  highlight(s: string, sectionTitle?: string) {
    const size = 10.5
    const lineH = 15.5
    const pad = 14
    const lines = wrap(s, this.f.body, size, CONTENT_W - pad * 2)
    let rest = lines
    while (rest.length) {
      const avail = PAGE_H - BOTTOM - this.y - pad * 2
      const fit = Math.max(1, Math.floor(avail / lineH))
      const chunk = rest.slice(0, fit)
      rest = rest.slice(fit)
      const h = chunk.length * lineH + pad * 2
      if (rest.length === 0 && this.y + h > PAGE_H - BOTTOM) this.overflow(sectionTitle)
      const d = roundedPath(CONTENT_W, h, 10)
      this.page.drawSvgPath(d, { x: MARGIN, y: PAGE_H - this.y, color: C.yellow })
      chunk.forEach((line, i) => this.text(line, MARGIN + pad, this.y + pad + i * lineH, size, this.f.body))
      this.y += h + 10
      if (rest.length) this.overflow(sectionTitle)
    }
  }

  metrics(items: Metric[], sectionTitle?: string) {
    const cols = Math.min(4, Math.max(1, items.length))
    const colW = CONTENT_W / cols
    for (let i = 0; i < items.length; i += cols) {
      const row = items.slice(i, i + cols)
      this.ensure(92, sectionTitle)
      row.forEach((m, j) => {
        const x = MARGIN + j * colW
        this.text(clean(m.value), x, this.y, 19, this.f.title)
        const labelLines = wrap(m.label, this.f.body, 8.5, colW - 12)
        labelLines.forEach((l, n) => this.text(l, x, this.y + 30 + n * 11, 8.5, this.f.body))
        if (m.source) {
          const srcTop = this.y + 30 + labelLines.length * 11 + 2
          wrap(m.source, this.f.bodyItalic, 7, colW - 12).forEach((l, n) =>
            this.text(l, x, srcTop + n * 9, 7, this.f.bodyItalic, C.muted),
          )
        }
      })
      this.y += 92
    }
    this.y += 4
  }

  list(items: string[], numbered: boolean, sectionTitle?: string) {
    if (items.length === 0) {
      this.paragraph('Nenhum item identificado.', 9.5, this.f.body, C.muted, 14, sectionTitle)
      return
    }
    items.forEach((item, idx) => {
      const lines = wrap(item, this.f.body, 10, CONTENT_W - 22)
      lines.forEach((line, n) => {
        this.ensure(15, sectionTitle)
        if (n === 0) {
          const mark = numbered ? `${idx + 1}.` : '•'
          this.text(mark, MARGIN, this.y, 10, this.f.bodyBold, numbered ? C.ink : C.muted)
        }
        this.text(line, MARGIN + 22, this.y, 10, this.f.body)
        this.y += 15
      })
      this.y += 4
    })
    this.y += 4
  }

  table(t: Column, sectionTitle?: string) {
    const size = 8.5
    const lineH = 11.5
    const pad = 6
    const total = (t.widths ?? t.headers.map(() => 1)).reduce((a, b) => a + b, 0)
    const colW = (t.widths ?? t.headers.map(() => 1)).map((w) => (w / total) * CONTENT_W)

    const drawRow = (cells: string[], header: boolean) => {
      const cellLines = cells.map((c, i) => wrap(c, header ? this.f.bodyBold : this.f.body, size, colW[i] - pad * 2))
      const rowH = Math.max(1, ...cellLines.map((l) => l.length)) * lineH + pad * 2
      this.ensure(rowH, sectionTitle)
      let x = MARGIN
      cellLines.forEach((lines, i) => {
        this.page.drawRectangle({
          x,
          y: PAGE_H - this.y - rowH,
          width: colW[i],
          height: rowH,
          borderColor: C.rule,
          borderWidth: 0.6,
          color: header ? TABLE_HEAD_FILL : undefined,
        })
        lines.forEach((line, n) =>
          this.text(line, x + pad, this.y + pad + n * lineH, size, header ? this.f.bodyBold : this.f.body),
        )
        x += colW[i]
      })
      this.y += rowH
    }

    drawRow(t.headers, true)
    t.rows.forEach((r) => drawRow(r, false))
    this.y += 10
  }

  images(items: { url: string; caption: string }[], loaded: Map<string, PDFImage>, sectionTitle?: string) {
    const gap = 16
    const colW = (CONTENT_W - gap) / 2
    for (let i = 0; i < items.length; i += 2) {
      const pair = items.slice(i, i + 2)
      const boxH = pair.some((it) => loaded.has(it.url)) ? 190 : 0
      this.ensure(boxH + 30, sectionTitle)
      pair.forEach((it, j) => {
        const x = MARGIN + j * (colW + gap)
        const img = loaded.get(it.url)
        if (img) {
          const scale = Math.min(colW / img.width, boxH / img.height)
          const w = img.width * scale
          const h = img.height * scale
          this.page.drawImage(img, { x, y: PAGE_H - this.y - h, width: w, height: h })
        }
        const capLines = wrap(it.caption, this.f.bodyItalic, 8, colW)
        capLines.forEach((l, n) => this.text(l, x, this.y + boxH + 4 + n * 10, 8, this.f.bodyItalic, C.muted))
      })
      this.y += boxH + 30
    }
    this.y += 4
  }
}

async function loadImages(doc: PDFDocument, sections: Section[]): Promise<Map<string, PDFImage>> {
  const urls = new Set<string>()
  for (const s of sections) for (const b of s.blocks) if (b.type === 'images') b.items.forEach((i) => urls.add(i.url))
  const out = new Map<string, PDFImage>()
  await Promise.all(
    [...urls].map(async (url) => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
        if (!res.ok) return
        const bytes = new Uint8Array(await res.arrayBuffer())
        const isPng = bytes[0] === 0x89 && bytes[1] === 0x50
        const isJpg = bytes[0] === 0xff && bytes[1] === 0xd8
        if (!isPng && !isJpg) return
        out.set(url, isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes))
      } catch {
        // imagem indisponível: a legenda continua no relatório
      }
    }),
  )
  return out
}

export async function buildReportPdf(data: ReportDocument): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(clean(`Diagnóstico Digital - ${data.cover.business}`))
  doc.setAuthor(clean(data.brand))

  const f = {} as Fonts
  for (const key of Object.keys(FONT_FILES) as (keyof typeof FONT_FILES)[]) {
    const bytes = readFileSync(path.join(FONT_DIR, FONT_FILES[key]))
    // Fonte completa (sem subconjunto): o subconjunto do fontkit deixava vogais sem glifo nos leitores de PDF.
    f[key] = await doc.embedFont(bytes, { subset: false })
  }

  const images = await loadImages(doc, data.sections)
  const w = new Writer(doc, f)
  w.onePage = data.onePagePerSection ?? true

  // Capa (página 1)
  const cover = data.cover
  w.newPage()
  const cover0 = w.page
  cover0.drawText(clean(cover.kicker.toUpperCase()), {
    x: MARGIN,
    y: PAGE_H - 60,
    size: 9,
    font: f.bodyBold,
    color: C.muted,
  })
  // Título em Archivo Black: a Caveat não renderizava todas as letras no PDF gerado.
  cover0.drawText(clean(cover.title), { x: MARGIN, y: PAGE_H - 170, size: 34, font: f.title, color: C.ink })
  cover0.drawText(clean(cover.subtitle.toUpperCase()), {
    x: MARGIN,
    y: PAGE_H - 200,
    size: 20,
    font: f.title,
    color: C.ink,
  })
  cover0.drawText(clean(cover.business.toUpperCase()), {
    x: MARGIN,
    y: PAGE_H - 300,
    size: 26,
    font: f.title,
    color: C.ink,
  })
  let cy = PAGE_H - 325
  for (const line of wrap(cover.intro, f.body, 11, 380)) {
    cover0.drawText(line, { x: MARGIN, y: cy, size: 11, font: f.body, color: C.ink })
    cy -= 16
  }
  cy = PAGE_H - 440
  for (const g of cover.groups) {
    cover0.drawText(clean(g.label.toUpperCase()), { x: MARGIN, y: cy, size: 8.5, font: f.bodyBold, color: C.muted })
    cy -= 13
    for (const line of wrap(g.text, f.body, 9.5, CONTENT_W)) {
      cover0.drawText(line, { x: MARGIN, y: cy, size: 9.5, font: f.body, color: C.ink })
      cy -= 13
    }
    cy -= 10
  }
  cover0.drawText(clean(cover.credit), { x: MARGIN, y: 110, size: 8.5, font: f.body, color: C.muted })
  cover0.drawText(clean(data.brand), { x: MARGIN, y: 94, size: 16, font: f.title, color: C.ink })
  cover0.drawText(clean(cover.site), { x: MARGIN, y: 72, size: 9, font: f.body, color: C.ink })
  cover0.drawText(clean(cover.slogan), {
    x: PAGE_W - MARGIN - f.body.widthOfTextAtSize(clean(cover.slogan), 9),
    y: 72,
    size: 9,
    font: f.body,
    color: C.ink,
  })

  // Seções
  for (const s of data.sections) {
    w.newPage()
    const pageTitle = `${s.number} · ${s.title}`
    const circle = roundedPath(28, 28, 14)
    w.page.drawSvgPath(circle, { x: MARGIN, y: PAGE_H - TOP + 4, color: C.rule })
    w.text(s.number, MARGIN + 6, TOP + 9, 10, f.bodyBold)
    w.text(clean(s.title.toUpperCase()), MARGIN + 40, TOP - 2, 17, f.title)
    if (s.subtitle) w.text(clean(s.subtitle.toLowerCase()), MARGIN + 40, TOP + 22, 10, f.bodyItalic, C.muted)
    w.page.drawLine({
      start: { x: MARGIN, y: PAGE_H - TOP - 40 },
      end: { x: PAGE_W - MARGIN, y: PAGE_H - TOP - 40 },
      thickness: 1,
      color: C.ink,
    })
    w.y = TOP + 56

    try {
      for (const b of s.blocks) {
        switch (b.type) {
          case 'label':
            w.label(b.text, pageTitle)
            break
          case 'paragraph':
            w.paragraph(b.text, 10, undefined, C.ink, 15, pageTitle)
            break
          case 'highlight':
            w.highlight(b.text, pageTitle)
            break
          case 'metrics':
            w.metrics(b.items, pageTitle)
            break
          case 'bullets':
            w.list(b.items, false, pageTitle)
            break
          case 'numbered':
            w.list(b.items, true, pageTitle)
            break
          case 'table':
            w.table(b.table, pageTitle)
            break
          case 'images':
            w.images(b.items, images, pageTitle)
            break
          case 'sources':
            w.paragraph(b.text, 7.5, f.body, C.muted, 11, pageTitle)
            break
        }
      }
    } catch (err) {
      if (!(err instanceof PageFull)) throw err
      console.warn(`[relatorio] seção "${s.title}" foi resumida para caber em uma página`)
      w.text('(conteúdo resumido para caber na página)', MARGIN, PAGE_H - BOTTOM + 8, 7.5, f.bodyItalic, C.muted)
    }
  }

  // Rodapé: da página 2 em diante, "NN" no formato de dois dígitos
  doc.getPages().forEach((p, i) => {
    if (i === 0) return
    const num = String(i + 1).padStart(2, '0')
    p.drawText(clean(data.footerLabel), { x: MARGIN, y: 30, size: 8, font: f.body, color: C.muted })
    const brandW = f.bodyBold.widthOfTextAtSize(clean(data.brand), 8)
    const numW = f.title.widthOfTextAtSize(num, 10)
    const rightX = PAGE_W - MARGIN
    p.drawText(num, { x: rightX - numW, y: 28, size: 10, font: f.title, color: C.ink })
    p.drawText(clean(data.brand), { x: rightX - numW - 10 - brandW, y: 30, size: 8, font: f.bodyBold, color: C.ink })
  })

  return doc.save()
}
