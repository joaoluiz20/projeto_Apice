import { createHmac, randomInt, timingSafeEqual } from 'crypto'
import { prisma } from '@/lib/db'

// Código de verificação por email. Guardado na tabela VerificationToken como
// "<hmac>.<tentativas>.<criadoEmMs>", com identifier "signup:<email>".
const CODE_TTL_MS = 10 * 60 * 1000
const RESEND_COOLDOWN_MS = 60 * 1000
const MAX_ATTEMPTS = 5

type Stored = { hash: string; attempts: number; createdAt: number }

export function signupIdentifier(email: string) {
  return `signup:${email}`
}

export function hashCode(email: string, code: string, secret: string) {
  return createHmac('sha256', secret).update(`${email}:${code}`).digest('hex')
}

export function encodeStored(s: Stored) {
  return `${s.hash}.${s.attempts}.${s.createdAt}`
}

export function decodeStored(token: string): Stored | null {
  const [hash, attempts, createdAt] = token.split('.')
  const a = Number(attempts)
  const c = Number(createdAt)
  if (!hash || !Number.isInteger(a) || !Number.isInteger(c)) return null
  return { hash, attempts: a, createdAt: c }
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET não configurado')
  return secret
}

export type IssueResult =
  | { ok: true; code: string }
  | { ok: false; reason: 'cooldown'; retryAfterSec: number }

export async function issueSignupCode(email: string): Promise<IssueResult> {
  const identifier = signupIdentifier(email)
  const now = Date.now()

  const latest = await prisma.verificationToken.findFirst({
    where: { identifier },
    orderBy: { expires: 'desc' },
  })
  const previous = latest ? decodeStored(latest.token) : null
  if (previous && now - previous.createdAt < RESEND_COOLDOWN_MS) {
    return {
      ok: false,
      reason: 'cooldown',
      retryAfterSec: Math.ceil((RESEND_COOLDOWN_MS - (now - previous.createdAt)) / 1000),
    }
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, '0')
  const stored: Stored = { hash: hashCode(email, code, getSecret()), attempts: 0, createdAt: now }

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: { identifier, token: encodeStored(stored), expires: new Date(now + CODE_TTL_MS) },
    }),
  ])
  return { ok: true, code }
}

export type CheckResult =
  | { ok: true }
  | { ok: false; reason: 'expired' | 'invalid' | 'too_many_attempts'; attemptsLeft?: number }

export async function checkSignupCode(email: string, code: string): Promise<CheckResult> {
  const identifier = signupIdentifier(email)
  const row = await prisma.verificationToken.findFirst({
    where: { identifier, expires: { gt: new Date() } },
    orderBy: { expires: 'desc' },
  })
  const stored = row ? decodeStored(row.token) : null
  if (!row || !stored) return { ok: false, reason: 'expired' }
  if (stored.attempts >= MAX_ATTEMPTS) return { ok: false, reason: 'too_many_attempts' }

  const given = Buffer.from(hashCode(email, code, getSecret()))
  const expected = Buffer.from(stored.hash)
  const matches = given.length === expected.length && timingSafeEqual(given, expected)

  if (matches) {
    await prisma.verificationToken.deleteMany({ where: { identifier } })
    return { ok: true }
  }

  const attempts = stored.attempts + 1
  await prisma.$transaction([
    prisma.verificationToken.delete({
      where: { identifier_token: { identifier, token: row.token } },
    }),
    prisma.verificationToken.create({
      data: {
        identifier,
        token: encodeStored({ ...stored, attempts }),
        expires: row.expires,
      },
    }),
  ])
  if (attempts >= MAX_ATTEMPTS) return { ok: false, reason: 'too_many_attempts' }
  return { ok: false, reason: 'invalid', attemptsLeft: MAX_ATTEMPTS - attempts }
}

export async function sendSignupCodeEmail(to: string, code: string) {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.EMAIL_FROM
  if (!apiKey || !from) throw new Error('EMAIL_NOT_CONFIGURED')

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: `Seu código de verificação: ${code}`,
      text: `Seu código de verificação é ${code}. Ele expira em 10 minutos. Se você não pediu este código, ignore este email.`,
      html: `<p>Seu código de verificação é <strong style="font-size:20px;letter-spacing:4px">${code}</strong>.</p><p>Ele expira em 10 minutos. Se você não pediu este código, ignore este email.</p>`,
    }),
  })
  if (!res.ok) throw new Error(`EMAIL_SEND_FAILED:${res.status}`)
}
