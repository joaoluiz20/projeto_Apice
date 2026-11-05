// Valida o formato do email. Retorna a mensagem de erro, ou null quando o email é válido.
// Não altera maiúsculas/minúsculas: o login compara o email exatamente como foi cadastrado.
const LOCAL_PART = /^[A-Za-z0-9](?:[A-Za-z0-9._%+-]*[A-Za-z0-9])?$/
const DOMAIN_LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/
const TLD = /^[A-Za-z]{2,63}$/

export function validateEmail(raw: unknown): string | null {
  const email = String(raw ?? '').trim()
  if (!email) return 'Informe o email'
  if (email.length > 254) return 'O email é muito longo'
  if (/\s/.test(email)) return 'O email não pode conter espaços'

  const at = email.lastIndexOf('@')
  if (at <= 0 || email.indexOf('@') !== at) return 'Email inválido. Use o formato nome@dominio.com'

  const local = email.slice(0, at)
  const domain = email.slice(at + 1)

  if (local.length > 64 || !LOCAL_PART.test(local) || local.includes('..')) {
    return 'Email inválido. Verifique o texto antes do @'
  }

  const labels = domain.split('.')
  if (labels.length < 2 || labels.some((label) => !DOMAIN_LABEL.test(label))) {
    return 'Email inválido. Verifique o domínio depois do @'
  }
  if (!TLD.test(labels[labels.length - 1])) {
    return 'Email inválido. A extensão do domínio (ex.: .com) está incorreta'
  }

  return null
}
