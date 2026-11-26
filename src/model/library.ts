import type { Document, SectionBlock, SectionChild } from './types'

export function defaultTemplateName(block: SectionBlock | SectionChild): string {
  const raw =
    block.type === 'section'
      ? block.title
      : block.type === 'paragraph'
        ? block.text
        : `${block.lead}${block.rest}`
  const trimmed = raw.replace(/\s+/g, ' ').trim()
  if (!trimmed) return fallbackName(block.type)
  return trimmed.length > 48 ? `${trimmed.slice(0, 48).trimEnd()}…` : trimmed
}

export function isUnsaved(baseline: Document | null, doc: Document): boolean {
  if (!baseline) return true
  return JSON.stringify(baseline) !== JSON.stringify(doc)
}

export function uniqueName(base: string, names: readonly string[]): string {
  if (!names.includes(base)) return base
  let count = 2
  while (names.includes(`${base} ${count}`)) count += 1
  return `${base} ${count}`
}

function fallbackName(type: SectionBlock['type'] | SectionChild['type']): string {
  if (type === 'section') return 'Section'
  if (type === 'paragraph') return 'Paragraph'
  if (type === 'line') return 'Line'
  return 'Entry'
}
