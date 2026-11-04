// Consulta pública de CNPJ (Receita Federal, via BrasilAPI). Sem chave de API.

export type CnpjInfo = {
  cnpj: string // somente dígitos
  razaoSocial?: string
  nomeFantasia?: string
  situacao?: string
  phones: string[] // telefones cadastrados na Receita, já formatados
  email?: string
  municipio?: string
  uf?: string
  socios: { nome: string; cargo?: string }[]
}

// Remove pontuação e valida o tamanho e os dígitos verificadores do CNPJ.
export function normalizeCnpj(raw?: string | null): string | null {
  const d = (raw ?? '').replace(/\D/g, '')
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return null
  const check = (base: string, weights: number[]) => {
    const sum = base.split('').reduce((s, n, i) => s + Number(n) * weights[i], 0)
    const r = sum % 11
    return r < 2 ? 0 : 11 - r
  }
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const d1 = check(d.slice(0, 12), w1)
  const d2 = check(d.slice(0, 12) + d1, w2)
  return d[12] === String(d1) && d[13] === String(d2) ? d : null
}

// Acha um CNPJ escrito em um texto (ex.: rodapé do site). Retorna só os dígitos válidos.
export function findCnpjInText(text: string): string | null {
  const re = /\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g
  for (const m of text.matchAll(re)) {
    const ok = normalizeCnpj(m[0])
    if (ok) return ok
  }
  return null
}

function formatPhone(ddd?: string | null, num?: string | null): string | null {
  const digits = `${ddd ?? ''}${num ?? ''}`.replace(/\D/g, '')
  if (digits.length < 10) return null
  const area = digits.slice(0, 2)
  const rest = digits.slice(2)
  const body = rest.length === 9 ? `${rest.slice(0, 5)}-${rest.slice(5)}` : `${rest.slice(0, 4)}-${rest.slice(4)}`
  return `(${area}) ${body}`
}

export async function lookupCnpj(raw?: string | null): Promise<CnpjInfo | null> {
  const cnpj = normalizeCnpj(raw)
  if (!cnpj) return null
  try {
    const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
      // A BrasilAPI responde 403 para o User-Agent padrão do Node: usa um de navegador.
      headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36' },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null
    const j = await res.json()
    const phones = [
      formatPhone(j.ddd_telefone_1?.slice(0, 2), j.ddd_telefone_1?.slice(2)),
      formatPhone(j.ddd_telefone_2?.slice(0, 2), j.ddd_telefone_2?.slice(2)),
    ].filter((p): p is string => !!p)
    return {
      cnpj,
      razaoSocial: j.razao_social || undefined,
      nomeFantasia: j.nome_fantasia || undefined,
      situacao: j.descricao_situacao_cadastral || undefined,
      phones: [...new Set(phones)],
      email: j.email ? String(j.email).toLowerCase() : undefined,
      municipio: j.municipio || undefined,
      uf: j.uf || undefined,
      socios: (j.qsa ?? []).map((s: any) => ({ nome: s.nome_socio, cargo: s.qualificacao_socio || undefined })),
    }
  } catch {
    return null
  }
}
