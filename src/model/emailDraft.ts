import { signaturePlace } from './signaturePlace'
import type { Document, SectionBlock, SectionChild, SignatureMark } from './types'

export type EmailField = 'from' | 'to' | 'cc' | 'subject'

export type EmailClient = {
  id: 'outlook' | 'gmail' | 'icloud' | 'yahoo' | 'thunderbird' | 'aol'
  name: string
  extension: '.eml'
  opensUnsent: boolean
  detail: string
  rows: readonly EmailField[]
}

export const EMAIL_CLIENTS: readonly EmailClient[] = [
  {
    id: 'outlook',
    name: 'Outlook',
    extension: '.eml',
    opensUnsent: true,
    detail: 'Outlook opens this .eml as an unsent message.',
    rows: ['from', 'to', 'cc', 'subject'],
  },
  {
    id: 'gmail',
    name: 'Gmail',
    extension: '.eml',
    opensUnsent: false,
    detail: 'Gmail message file (.eml). Gmail opens it as a message.',
    rows: ['to', 'subject'],
  },
  {
    id: 'icloud',
    name: 'iCloud',
    extension: '.eml',
    opensUnsent: true,
    detail: 'Apple Mail opens this .eml as an unsent message and can sync it to iCloud.',
    rows: ['from', 'to', 'subject'],
  },
  {
    id: 'yahoo',
    name: 'Yahoo',
    extension: '.eml',
    opensUnsent: false,
    detail: 'Yahoo message file (.eml). Yahoo Mail opens it as a message.',
    rows: ['to', 'subject'],
  },
  {
    id: 'thunderbird',
    name: 'Thunderbird',
    extension: '.eml',
    opensUnsent: true,
    detail: 'Thunderbird opens this .eml as an unsent message.',
    rows: ['from', 'to', 'subject'],
  },
  {
    id: 'aol',
    name: 'AOL',
    extension: '.eml',
    opensUnsent: false,
    detail: 'AOL message file (.eml). AOL Mail opens it as a message.',
    rows: ['to', 'subject'],
  },
]

export type EmailTarget = EmailClient['id']

export type EmailPreviewPart = {
  texts: string[]
  mark: SignatureMark | null
}

export type EmailPreviewModel = {
  to: string
  subject: string
  from: string
  parts: EmailPreviewPart[]
}

const BODY_SKIP = new Set(['to', 'subject'])

export function emailClient(target: EmailTarget): EmailClient {
  const client = EMAIL_CLIENTS.find((item) => item.id === target)
  if (!client) throw new Error(`Unknown mail app: ${target}`)
  return client
}

export function emailPreviewModel(doc: Document): EmailPreviewModel {
  const parts: EmailPreviewPart[] = []
  for (const section of doc.sections) {
    if (BODY_SKIP.has(titleKey(section.title))) continue
    const texts = section.children.map(childText).filter(Boolean)
    const mark = section.mark?.src.startsWith('data:image/') ? section.mark : null
    if (texts.length === 0 && !mark) continue
    parts.push({ texts, mark })
  }
  return {
    to: headerValue(textOf(doc, 'to')),
    subject: headerValue(textOf(doc, 'subject')),
    from: fromHeader(doc) ?? '',
    parts,
  }
}

export function emailDraftFile(
  doc: Document,
  name: string,
  target: EmailTarget,
): { filename: string; contents: string } {
  const client = emailClient(target)
  const to = headerValue(textOf(doc, 'to'))
  const subject = headerValue(textOf(doc, 'subject'))
  const lines = ['MIME-Version: 1.0']
  if (client.opensUnsent) lines.unshift('X-Unsent: 1')
  else lines.push(`Date: ${rfc5322Date(new Date())}`, `Message-ID: <${crypto.randomUUID()}@draftor.local>`)
  const from = fromHeader(doc)
  if (from) lines.push(`From: ${from}`)
  lines.push(`To: ${to}`, `Subject: ${encodeSubject(subject)}`)
  const mark = signatureMark(doc)
  const image = mark ? parseDataUrl(mark.src) : null
  if (image) {
    const boundary = `draftor_${crypto.randomUUID().replace(/-/g, '')}`
    lines.push(`Content-Type: multipart/related; boundary="${boundary}"`, '')
    lines.push(
      `--${boundary}`,
      'Content-Type: text/html; charset=utf-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      htmlBody(doc),
      `--${boundary}`,
      `Content-Type: ${image.mime}`,
      'Content-Transfer-Encoding: base64',
      'Content-ID: <signature-mark>',
      'Content-Disposition: inline',
      '',
      wrapBase64(image.base64),
      `--${boundary}--`,
      '',
    )
  } else {
    const body = bodyOf(doc).replace(/\r\n/g, '\n').replace(/\n/g, '\r\n')
    lines.push('Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: 8bit', '', body)
  }
  return {
    filename: `${fileBase(name)} - ${client.name} draft${client.extension}`,
    contents: lines.join('\r\n'),
  }
}

function signatureMark(doc: Document): SignatureMark | null {
  for (const section of doc.sections) {
    if (titleKey(section.title) !== 'signature' || !section.mark?.src.startsWith('data:image/')) continue
    return section.mark
  }
  return null
}

function htmlBody(doc: Document): string {
  const parts: string[] = []
  for (const section of doc.sections) {
    if (BODY_SKIP.has(titleKey(section.title))) continue
    parts.push(sectionHtml(section))
  }
  return `<!DOCTYPE html><html><body>${parts.join('')}</body></html>`
}

function sectionHtml(section: SectionBlock): string {
  const parts: string[] = []
  section.children.forEach((child, index) => {
    const text = childText(child)
    if (text) parts.push(`<p>${escapeHtml(text).replaceAll('\n', '<br>')}</p>`)
    if (index === 0 && section.mark?.src.startsWith('data:image/')) parts.push(markImageTag(section.mark))
  })
  if (section.children.length === 0 && section.mark?.src.startsWith('data:image/')) {
    parts.push(markImageTag(section.mark))
  }
  return parts.join('')
}

function markImageTag(mark: SignatureMark): string {
  const place = signaturePlace(mark)
  const style = `display:block;margin:${place.y}px 0 0 ${place.x}px;max-width:220px;height:auto`
  return `<p><img src="cid:signature-mark" alt="" style="${style}"></p>`
}

function escapeHtml(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function parseDataUrl(src: string): { mime: string; base64: string } | null {
  const match = src.match(/^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/)
  if (!match) return null
  return { mime: match[1], base64: match[2] }
}

function wrapBase64(value: string): string {
  return value.replace(/(.{76})/g, '$1\r\n')
}

function bodyOf(doc: Document): string {
  const parts: string[] = []
  for (const section of doc.sections) {
    if (BODY_SKIP.has(titleKey(section.title))) continue
    const text = section.children.map(childText).filter(Boolean).join('\n\n')
    if (text) parts.push(text)
  }
  return parts.join('\n\n')
}

function textOf(doc: Document, key: string): string {
  const section = doc.sections.find((item) => titleKey(item.title) === key)
  if (!section) return ''
  return section.children.map(childText).filter(Boolean).join('\n')
}

function childText(child: SectionChild): string {
  if (child.type === 'paragraph') return child.text.trim()
  if (child.type === 'line') {
    const chips = child.chips?.map((chip) => chip.text.trim()).filter(Boolean) ?? []
    const rest = chips.length > 0 ? chips.join(child.chipJoin ?? ', ') : child.rest.trim()
    return [child.lead.trim(), rest].filter(Boolean).join(' ')
  }
  const bullets = child.bullets.map((bullet) => bullet.text.trim()).filter(Boolean)
  return [child.lead.trim(), child.rest.trim(), ...bullets].filter(Boolean).join('\n')
}

function fromHeader(doc: Document): string | null {
  const email = findEmail(`${doc.header.contact} ${doc.header.links}`)
  if (!email) return null
  const name = headerValue(doc.header.name)
  return name ? `${name} <${email}>` : email
}

function findEmail(text: string): string | null {
  const match = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)
  return match ? match[0] : null
}

function headerValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim()
}

function encodeSubject(value: string): string {
  if (/^[\t\x20-\x7E]*$/.test(value)) return value
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `=?UTF-8?B?${btoa(binary)}?=`
}

function titleKey(title: string): string {
  return title.toLowerCase().replace(/:$/, '').trim()
}

function rfc5322Date(date: Date): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${days[date.getUTCDay()]}, ${pad(date.getUTCDate())} ${months[date.getUTCMonth()]} ${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} +0000`
}

function fileBase(name: string): string {
  const clean = name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  return clean || 'Email'
}
