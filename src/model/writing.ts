import { updateBullet, updateChip, updateEntry, updateHeader, updateLine, updateParagraph } from './document'
import type { Document } from './types'

export type TextSpot =
  | { scope: 'name' }
  | { scope: 'contact' }
  | { scope: 'links' }
  | { scope: 'paragraph'; blockId: string }
  | { scope: 'line-lead'; blockId: string }
  | { scope: 'line-rest'; blockId: string }
  | { scope: 'chip'; chipId: string }
  | { scope: 'entry-lead'; blockId: string }
  | { scope: 'entry-rest'; blockId: string }
  | { scope: 'bullet'; bulletId: string }

export type WritingNote = {
  id: string
  tone: 'grammar' | 'wording'
  title: string
  detail: string
  before: string
  after: string | null
  spot: TextSpot
}

type Sample = { spot: TextSpot; text: string; prose: boolean }

const LIMIT = 5

export function writingNotes(doc: Document): WritingNote[] {
  const notes: WritingNote[] = []
  for (const sample of samples(doc)) {
    for (const note of notesFor(sample)) {
      notes.push(note)
      if (notes.length >= LIMIT) return notes
    }
  }
  return notes
}

export function applyWriting(doc: Document, note: WritingNote): Document {
  if (note.after == null || note.after === note.before) return doc
  const text = note.after
  switch (note.spot.scope) {
    case 'name':
      return updateHeader(doc, { name: text })
    case 'contact':
      return updateHeader(doc, { contact: text })
    case 'links':
      return updateHeader(doc, { links: text })
    case 'paragraph':
      return updateParagraph(doc, note.spot.blockId, text)
    case 'line-lead':
      return updateLine(doc, note.spot.blockId, { lead: text })
    case 'line-rest':
      return updateLine(doc, note.spot.blockId, { rest: text })
    case 'chip':
      return updateChip(doc, note.spot.chipId, text)
    case 'entry-lead':
      return updateEntry(doc, note.spot.blockId, { lead: text })
    case 'entry-rest':
      return updateEntry(doc, note.spot.blockId, { rest: text })
    case 'bullet':
      return updateBullet(doc, note.spot.bulletId, text)
    default:
      return doc
  }
}

function samples(doc: Document): Sample[] {
  const list: Sample[] = []
  push(list, { scope: 'name' }, doc.header.name, false)
  push(list, { scope: 'contact' }, doc.header.contact, false)
  push(list, { scope: 'links' }, doc.header.links, false)
  for (const section of doc.sections) {
    for (const child of section.children) {
      if (child.type === 'paragraph') push(list, { scope: 'paragraph', blockId: child.id }, child.text, true)
      if (child.type === 'line') {
        push(list, { scope: 'line-lead', blockId: child.id }, child.lead, false)
        if (!child.chips?.length) push(list, { scope: 'line-rest', blockId: child.id }, child.rest, looksLikeProse(child.rest))
        for (const chip of child.chips ?? []) push(list, { scope: 'chip', chipId: chip.id }, chip.text, false)
      }
      if (child.type === 'entry') {
        push(list, { scope: 'entry-lead', blockId: child.id }, child.lead, looksLikeProse(child.lead))
        push(list, { scope: 'entry-rest', blockId: child.id }, child.rest, looksLikeProse(child.rest))
        for (const bullet of child.bullets) push(list, { scope: 'bullet', bulletId: bullet.id }, bullet.text, true)
      }
    }
  }
  return list
}

function push(list: Sample[], spot: TextSpot, text: string, prose: boolean) {
  if (!text.trim() || /^https?:\/\//i.test(text.trim())) return
  list.push({ spot, text, prose })
}

function looksLikeProse(text: string): boolean {
  const words = text.trim().split(/\s+/).filter(Boolean)
  return words.length >= 6 && !text.includes('|')
}

function notesFor(sample: Sample): WritingNote[] {
  const notes: WritingNote[] = []
  const add = (id: string, tone: WritingNote['tone'], title: string, detail: string, after: string | null) => {
    if (after != null && after === sample.text) return
    notes.push({
      id: `${id}:${spotKey(sample.spot)}`,
      tone,
      title,
      detail,
      before: sample.text,
      after,
      spot: sample.spot,
    })
  }

  const spaced = sample.text.replace(/[^\S\n]{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1')
  if (spaced !== sample.text) {
    add('spacing', 'grammar', 'Extra spaces', 'Close up the extra space so the line reads cleanly.', spaced)
  }

  const repeated = sample.text.replace(/\b([A-Za-z]+)\s+\1\b/gi, (match, word: string) =>
    /^(had|that)$/i.test(word) ? match : word,
  )
  if (repeated !== sample.text) {
    add('repeat', 'grammar', 'Repeated word', 'One of these words is written twice.', repeated)
  }

  const articles = fixArticles(sample.text)
  if (articles !== sample.text) {
    add('article', 'grammar', 'A or an', 'Use an before a vowel sound, and a before a consonant sound.', articles)
  }

  const contractions = fixContractions(sample.text)
  if (contractions !== sample.text) {
    add('contraction', 'grammar', 'Its or your', 'This contraction does not match the words around it.', contractions)
  }

  if (sample.prose && /^[a-z]/.test(sample.text) && sample.text.trim().length > 8) {
    const capped = sample.text.replace(/^[a-z]/, (letter) => letter.toUpperCase())
    add('capital', 'grammar', 'Start with a capital', 'A sentence starts with a capital letter.', capped)
  }

  if (sample.prose && sample.spot.scope === 'bullet') {
    const dropped = sample.text.replace(/^I\s+([a-z])/i, (_, letter: string) => letter.toUpperCase())
    if (dropped !== sample.text) {
      add('leading-i', 'wording', 'Lead with the verb', 'A point reads stronger without a leading I.', dropped)
    }
  }

  if (sample.prose) {
    const tighter = sample.text
      .replace(/\b(very|really|just)\s+/gi, '')
      .replace(/\bin order to\b/gi, 'to')
      .replace(/\bdue to the fact that\b/gi, 'because')
      .replace(/\ba lot of\b/gi, 'many')
      .replace(/\butilize\b/gi, 'use')
      .replace(/\butilized\b/gi, 'used')
    if (tighter !== sample.text) {
      add('filler', 'wording', 'Tighter wording', 'Cut the filler so the point lands faster.', tighter)
    }
    if (/\bresponsible for\b/i.test(sample.text)) {
      add(
        'responsible',
        'wording',
        'Name the action',
        'Responsible for hides the verb. Led is a starting point you can change.',
        sample.text.replace(/\bresponsible for\s+/i, 'Led '),
      )
    }
    if (/\bworked on\b/i.test(sample.text)) {
      add(
        'worked-on',
        'wording',
        'Say what changed',
        'Worked on is vague. Built is a starting point if you made something.',
        sample.text.replace(/\bworked on\s+/i, 'Built '),
      )
    }
    if (/\bhelped\b/i.test(sample.text)) {
      add('helped', 'wording', 'Be specific', 'Helped does not say what you did. Name the action.', null)
    }
    if (sample.text.trim().length > 220) {
      add('long', 'wording', 'Shorten this point', 'Lead with the result and cut the rest so it fits a resume line.', null)
    }
  }

  return notes
}

function fixArticles(text: string): string {
  return text.replace(/\b(a|an)\s+([A-Za-z][\w'-]*)/gi, (match, article: string, word: string) => {
    const vowel = /^[aeiou]/i.test(word)
    const wantsAn = vowel ? !/^(uni|use|one|euro)/i.test(word) : /^(hour|honest|honor|honour|heir)/i.test(word)
    const isAn = /^an$/i.test(article)
    if (wantsAn === isAn) return match
    const next = wantsAn ? 'an' : 'a'
    const cased = article[0] === article[0].toUpperCase() ? next[0].toUpperCase() + next.slice(1) : next
    return `${cased} ${word}`
  })
}

function fixContractions(text: string): string {
  return text
    .replace(/\bits\s+(a|an|the|going|been|not)\b/gi, "it's $1")
    .replace(/\bit's\s+(own|way)\b/gi, 'its $1')
    .replace(/\byour\s+(a|an|going|not)\b/gi, "you're $1")
    .replace(/\byou're\s+(own|name)\b/gi, 'your $1')
}

function spotKey(spot: TextSpot): string {
  switch (spot.scope) {
    case 'name':
    case 'contact':
    case 'links':
      return spot.scope
    case 'chip':
      return `chip:${spot.chipId}`
    case 'bullet':
      return `bullet:${spot.bulletId}`
    default:
      return `${spot.scope}:${spot.blockId}`
  }
}
