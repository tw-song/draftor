import type { Document, HeaderBlock, SectionBlock, SectionChild } from './types'

export type LibraryBlock = HeaderBlock | SectionBlock | SectionChild

export function defaultTemplateName(block: LibraryBlock): string {
  const raw =
    block.type === 'header'
      ? block.name || block.contact || block.links
      : block.type === 'section'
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

function fallbackName(type: LibraryBlock['type']): string {
  if (type === 'header') return 'Header'
  if (type === 'section') return 'Section'
  if (type === 'paragraph') return 'Paragraph'
  if (type === 'line') return 'Line'
  return 'Entry'
}

export function blockPlainText(block: LibraryBlock): string {
  if (block.type === 'header') return [block.name, block.contact, block.links].filter((part) => part.trim()).join('\n')
  if (block.type === 'section') return [block.title, ...block.children.map((child) => blockPlainText(child))].filter((part) => part.trim()).join('\n')
  if (block.type === 'paragraph') return block.text
  if (block.type === 'line') return `${block.lead}${block.chips?.map((chip) => chip.text).join(block.chipJoin ?? ', ') || block.rest}`
  return [ `${block.lead}${block.rest}`, ...block.bullets.map((bullet) => bullet.text) ].filter((part) => part.trim()).join('\n')
}
