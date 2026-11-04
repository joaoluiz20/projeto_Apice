import { findCnpjInText } from './cnpj'

// Coleta pública de informações do site e do Instagram de um lead, usada no relatório PDF.
// Tudo é "melhor esforço": se a página não responder, o campo volta vazio e o relatório avisa.

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
const MAX_HTML = 1_500_000

export type SiteScan = {
  url: string
  ok: boolean
  title?: string
  description?: string
  headings: string[]
  image?: string // og:image (URL absoluta)
  hasWhatsapp: boolean
  hasForm: boolean
  instagramLink?: string // link de Instagram encontrado no site
  cnpj?: string // CNPJ válido escrito na página (ex.: rodapé)
}

export type InstagramScan = {
  handle: string
  url: string
  ok: boolean
  fullName?: string
  bio?: string
  category?: string
  followers?: number
  following?: number
  posts?: number
  externalUrl?: string
  image?: string
}

function decode(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, ' ')
    .trim()
}

function meta(html: string, key: string): string | undefined {
  const re1 = new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]*content=["']([^"']*)["']`, 'i')
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${key}["']`, 'i')
  const m = html.match(re1) ?? html.match(re2)
  return m ? decode(m[1]) || undefined : undefined
}

async function getText(url: string, headers: Record<string, string> = {}): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9', ...headers },
      redirect: 'follow',
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const text = await res.text()
    return text.slice(0, MAX_HTML)
  } catch {
    return null
  }
}

function normalizeUrl(raw: string): string {
  const v = raw.trim()
  return /^https?:\/\//i.test(v) ? v : `https://${v}`
}

export async function scanSite(raw?: string | null): Promise<SiteScan | null> {
  if (!raw?.trim()) return null
  const url = normalizeUrl(raw)
  const html = await getText(url)
  if (!html) return { url, ok: false, headings: [], hasWhatsapp: false, hasForm: false }

  const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const headings = [...html.matchAll(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi)]
    .map((m) => decode(m[1].replace(/<[^>]+>/g, ' ')))
    .filter((h) => h.length > 2 && h.length < 140)
  const ogImage = meta(html, 'og:image')
  let image: string | undefined
  if (ogImage) {
    try {
      image = new URL(ogImage, url).toString()
    } catch {
      image = undefined
    }
  }
  const ig = html.match(/https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9_.]+)/i)

  return {
    url,
    ok: true,
    title: meta(html, 'og:title') ?? (titleTag ? decode(titleTag[1]) : undefined),
    description: meta(html, 'description') ?? meta(html, 'og:description'),
    headings: [...new Set(headings)].slice(0, 6),
    image,
    hasWhatsapp: /wa\.me\/|api\.whatsapp\.com|web\.whatsapp\.com/i.test(html),
    hasForm: /<form[\s>]/i.test(html),
    instagramLink: ig && !['p', 'reel', 'explore'].includes(ig[1].toLowerCase()) ? ig[0] : undefined,
    cnpj: findCnpjInText(html.replace(/<[^>]+>/g, ' ')) ?? undefined,
  }
}

export function instagramHandle(raw?: string | null): string | null {
  if (!raw?.trim()) return null
  const v = raw.trim()
  const fromUrl = v.match(/instagram\.com\/([A-Za-z0-9_.]+)/i)
  const handle = (fromUrl ? fromUrl[1] : v.replace(/^@/, '')).replace(/\/.*$/, '')
  return /^[A-Za-z0-9_.]{1,30}$/.test(handle) ? handle : null
}

function parseCount(s: string): number | undefined {
  const m = s
    .trim()
    .toLowerCase()
    .match(/^([\d.,]+)\s*(k|m|mil|mi)?/)
  if (!m) return undefined
  let n = parseFloat(m[1].replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'))
  if (m[2] === 'k' || m[2] === 'mil') n *= 1_000
  if (m[2] === 'm' || m[2] === 'mi') n *= 1_000_000
  return Number.isFinite(n) ? Math.round(n) : undefined
}

export async function scanInstagram(raw?: string | null): Promise<InstagramScan | null> {
  const handle = instagramHandle(raw)
  if (!handle) return null
  const url = `https://www.instagram.com/${handle}/`

  // 1) Endpoint público usado pelo próprio site do Instagram (pode ser bloqueado).
  const api = await getText(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${handle}`, {
    'x-ig-app-id': '936619743392459',
    Accept: 'application/json',
  })
  if (api) {
    try {
      const u = JSON.parse(api)?.data?.user
      if (u) {
        return {
          handle,
          url,
          ok: true,
          fullName: u.full_name || undefined,
          bio: u.biography || undefined,
          category: u.category_name || undefined,
          followers: u.edge_followed_by?.count,
          following: u.edge_follow?.count,
          posts: u.edge_owner_to_timeline_media?.count,
          externalUrl: u.external_url || undefined,
          image: u.profile_pic_url_hd || u.profile_pic_url || undefined,
        }
      }
    } catch {
      // segue para a página pública
    }
  }

  // 2) Página pública: "1.234 seguidores, 56 seguindo, 78 publicações - ..."
  const html = await getText(url)
  const desc = html ? (meta(html, 'og:description') ?? meta(html, 'description')) : undefined
  if (!desc) return { handle, url, ok: false }
  const num = (re: RegExp) => {
    const m = desc.match(re)
    return m ? parseCount(m[1]) : undefined
  }
  return {
    handle,
    url,
    ok: true,
    fullName: html ? meta(html, 'og:title')?.replace(/\s*\(@.*$/, '') : undefined,
    followers: num(/([\d.,]+\s*(?:k|m|mil|mi)?)\s*(?:followers|seguidores)/i),
    following: num(/([\d.,]+\s*(?:k|m|mil|mi)?)\s*(?:following|seguindo)/i),
    posts: num(/([\d.,]+\s*(?:k|m|mil|mi)?)\s*(?:posts|publicaç)/i),
    bio:
      desc
        .split(/ - |: "/)
        .slice(1)
        .join(' ')
        .replace(/"$/, '') || undefined,
    image: html ? meta(html, 'og:image') : undefined,
  }
}
