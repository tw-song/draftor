import { promptsForTitle, type SectionPrompts } from '../template/prompts'
import type {
  ChipBlock,
  Document,
  DragKind,
  EntryBlock,
  HeaderBlock,
  LineBlock,
  PageRegion,
  ParagraphBlock,
  SectionBlock,
  SectionChild,
  SignatureMark,
} from './types'

export function createBlankDocument(): Document {
  return createDraftDocument([])
}

export function createDraftDocument(
  sections: readonly { title: string; child: 'paragraph' | 'line' | 'entry' }[],
): Document {
  return withPromptBlocks({
    header: {
      id: 'header',
      type: 'header',
      name: '',
      contact: '',
      links: '',
      region: 'header',
    },
    sections: sections.map((section) => ({
      id: uid('section'),
      type: 'section' as const,
      title: section.title,
      region: 'body' as const,
      children: [blankChild(section.child)],
    })),
  })
}

export function withPromptBlocks(doc: Document): Document {
  let changed = false
  const sections = doc.sections.map((section) => {
    const prompts = promptsForTitle(section.title)
    if (!prompts) return section
    const next = shapePromptSection(section, prompts)
    if (next !== section) changed = true
    return next
  })
  return changed ? { ...doc, sections } : doc
}

export function reorderSections(doc: Document, activeId: string, overId: string): Document {
  const from = doc.sections.findIndex((section) => section.id === activeId)
  const to = doc.sections.findIndex((section) => section.id === overId)
  if (from < 0 || to < 0 || from === to) return doc
  return { ...doc, sections: arrayMove(doc.sections, from, to) }
}

export function reorderBullets(doc: Document, activeId: string, overId: string): Document {
  if (activeId === overId) return doc
  let changed = false
  const sections = doc.sections.map((section) => {
    let childChanged = false
    const children = section.children.map((child) => {
      if (child.type !== 'entry') return child
      const from = child.bullets.findIndex((bullet) => bullet.id === activeId)
      const to = child.bullets.findIndex((bullet) => bullet.id === overId)
      if (from < 0 || to < 0) return child
      childChanged = true
      return { ...child, bullets: arrayMove(child.bullets, from, to) }
    })
    if (!childChanged) return section
    changed = true
    return { ...section, children }
  })
  return changed ? { ...doc, sections } : doc
}

export function moveChild(doc: Document, activeId: string, overId: string): Document {
  if (activeId === overId) return doc
  const from = locateChild(doc, activeId)
  if (!from) return doc

  if (overId.startsWith('body:')) {
    const toSectionId = overId.slice('body:'.length)
    const toSection = doc.sections.find((section) => section.id === toSectionId)
    if (!toSection) return doc
    if (from.child.type !== 'entry' && from.section.id !== toSectionId) return doc
    if (from.section.id === toSectionId) {
      const last = from.section.children.length - 1
      if (from.childIndex === last) return doc
      return reorderWithin(doc, from.section.id, from.childIndex, last)
    }
    return relocateEntry(doc, from, toSectionId, toSection.children.length)
  }

  const over = locateChild(doc, overId)
  if (!over) return doc
  if (from.section.id === over.section.id) {
    if (from.childIndex === over.childIndex) return doc
    return reorderWithin(doc, from.section.id, from.childIndex, over.childIndex)
  }
  if (from.child.type !== 'entry') return doc
  return relocateEntry(doc, from, over.section.id, over.childIndex)
}

export function applyDrag(
  doc: Document,
  active: { id: string; type: DragKind },
  over: { id: string; type: DragKind },
): Document {
  if (active.id === over.id) return doc
  if (active.type === 'section' && over.type === 'section') {
    return reorderSections(doc, active.id, over.id)
  }
  if (active.type === 'bullet' && over.type === 'bullet') {
    return reorderBullets(doc, active.id, over.id)
  }
  if (active.type === 'chip' && over.type === 'chip') {
    return reorderChips(doc, active.id, over.id)
  }
  if (active.type === 'entry' || active.type === 'line' || active.type === 'paragraph') {
    return moveChild(doc, active.id, over.id)
  }
  return doc
}

export function pageRegion(block: { region?: PageRegion } | undefined, fallback: PageRegion): PageRegion {
  const region = block?.region
  return region === 'header' || region === 'body' || region === 'footer' ? region : fallback
}

export function setPageRegion(doc: Document, blockId: string, region: PageRegion): Document {
  if (blockId === doc.header.id) {
    if (pageRegion(doc.header, 'header') === region) return doc
    return { ...doc, header: { ...doc.header, region } }
  }
  return mapSection(doc, blockId, (section) =>
    pageRegion(section, 'body') === region ? section : { ...section, region },
  )
}

export function updateHeader(
  doc: Document,
  patch: Partial<Pick<Document['header'], 'name' | 'contact' | 'links'>>,
): Document {
  const header = { ...doc.header, ...patch }
  if (
    header.name === doc.header.name &&
    header.contact === doc.header.contact &&
    header.links === doc.header.links
  ) {
    return doc
  }
  return { ...doc, header }
}

export function setSectionMark(doc: Document, sectionId: string, mark: SignatureMark | null): Document {
  return mapSection(doc, sectionId, (section) => {
    if (mark === null) {
      if (!section.mark) return section
      const next = { ...section }
      delete next.mark
      return next
    }
    if (
      section.mark?.kind === mark.kind &&
      section.mark.src === mark.src &&
      section.mark.x === mark.x &&
      section.mark.y === mark.y
    ) {
      return section
    }
    return { ...section, mark }
  })
}

export function updateSectionTitle(doc: Document, sectionId: string, title: string): Document {
  return mapSection(doc, sectionId, (section) =>
    section.title === title ? section : { ...section, title },
  )
}

export function updateParagraph(doc: Document, blockId: string, text: string): Document {
  return mapChild(doc, blockId, (child) => {
    if (child.type !== 'paragraph' || child.text === text) return child
    return { ...child, text }
  })
}

export function updateLine(
  doc: Document,
  blockId: string,
  patch: Partial<Pick<LineBlock, 'lead' | 'rest'>>,
): Document {
  return mapChild(doc, blockId, (child) => {
    if (child.type !== 'line') return child
    const next = { ...child, ...patch }
    if (next.lead === child.lead && next.rest === child.rest) return child
    return next
  })
}

export function updateEntry(
  doc: Document,
  blockId: string,
  patch: Partial<Pick<EntryBlock, 'lead' | 'rest'>>,
): Document {
  return mapChild(doc, blockId, (child) => {
    if (child.type !== 'entry') return child
    const next = { ...child, ...patch }
    if (next.lead === child.lead && next.rest === child.rest) return child
    return next
  })
}

export function lineDisplayRest(line: LineBlock): string {
  if (!line.chips || line.chips.length === 0) return line.rest
  const text = line.chips.map((chip) => chip.text.trim()).filter(Boolean)
  if (text.length === 0) return ''
  return text.join(line.chipJoin ?? ', ')
}

export function reorderChips(doc: Document, activeId: string, overId: string): Document {
  if (activeId === overId) return doc
  return mapLines(doc, (line) => {
    if (!line.chips) return line
    const from = line.chips.findIndex((chip) => chip.id === activeId)
    const to = line.chips.findIndex((chip) => chip.id === overId)
    if (from < 0 || to < 0) return line
    return withChips(line, arrayMove(line.chips, from, to))
  })
}

export function updateChip(doc: Document, chipId: string, text: string): Document {
  return mapLines(doc, (line) => {
    if (!line.chips) return line
    const index = line.chips.findIndex((chip) => chip.id === chipId)
    if (index < 0 || line.chips[index].text === text) return line
    const chips = line.chips.slice()
    chips[index] = { ...chips[index], text }
    return withChips(line, chips)
  })
}

export function addChip(doc: Document, lineId: string): Document {
  return mapChild(doc, lineId, (child) => {
    if (child.type !== 'line') return child
    const chips = [...(child.chips ?? []), { id: uid('chip'), text: 'New' }]
    return withChips(child, chips)
  })
}

export function deleteChip(doc: Document, chipId: string): Document {
  return mapLines(doc, (line) => {
    if (!line.chips?.some((chip) => chip.id === chipId)) return line
    return withChips(
      line,
      line.chips.filter((chip) => chip.id !== chipId),
    )
  })
}

export function updateBullet(doc: Document, bulletId: string, text: string): Document {
  return mapEntries(doc, (entry) => {
    const index = entry.bullets.findIndex((bullet) => bullet.id === bulletId)
    if (index < 0) return entry
    if (entry.bullets[index].text === text) return entry
    const bullets = entry.bullets.slice()
    bullets[index] = { ...bullets[index], text }
    return { ...entry, bullets }
  })
}

export function findBlock(doc: Document, id: string): HeaderBlock | SectionBlock | SectionChild | null {
  if (doc.header.id === id) return doc.header
  for (const section of doc.sections) {
    if (section.id === id) return section
    const child = section.children.find((item) => item.id === id)
    if (child) return child
  }
  return null
}

export function insertSavedBlock(
  doc: Document,
  block: HeaderBlock | SectionBlock | SectionChild,
  sectionId?: string,
): Document {
  if (block.type === 'header') {
    return updateHeader(doc, { name: block.name, contact: block.contact, links: block.links })
  }
  if (block.type === 'section') {
    return { ...doc, sections: [...doc.sections, cloneSection(block)] }
  }
  const child = cloneChild(block)
  const targetId =
    sectionId && doc.sections.some((section) => section.id === sectionId) ? sectionId : doc.sections.at(-1)?.id
  if (!targetId) {
    const section: SectionBlock = {
      id: uid('section'),
      type: 'section',
      title: 'Section:',
      region: 'body',
      children: [child],
    }
    return { ...doc, sections: [section] }
  }
  return mapSection(doc, targetId, (section) => ({
    ...section,
    children: [...section.children, child],
  }))
}

export function addSection(doc: Document, region: PageRegion = 'body'): Document {
  const section: SectionBlock = {
    id: uid('section'),
    type: 'section',
    title: 'New section:',
    region,
    children: [blankChild('paragraph')],
  }
  return { ...doc, sections: [...doc.sections, section] }
}

export function addChild(
  doc: Document,
  sectionId: string,
  type: 'paragraph' | 'line' | 'entry',
): Document {
  return mapSection(doc, sectionId, (section) => ({
    ...section,
    children: [...section.children, blankChild(type)],
  }))
}

export function addBullet(doc: Document, entryId: string): Document {
  return mapChild(doc, entryId, (child) => {
    if (child.type !== 'entry') return child
    return {
      ...child,
      bullets: [...child.bullets, { id: uid('bullet'), text: '' }],
    }
  })
}

export function duplicateBlock(doc: Document, id: string): Document {
  const sectionIndex = doc.sections.findIndex((section) => section.id === id)
  if (sectionIndex >= 0) {
    const sections = doc.sections.slice()
    sections.splice(sectionIndex + 1, 0, cloneSection(doc.sections[sectionIndex]))
    return { ...doc, sections }
  }

  for (let index = 0; index < doc.sections.length; index += 1) {
    const section = doc.sections[index]
    const childIndex = section.children.findIndex((child) => child.id === id)
    if (childIndex >= 0) {
      const children = section.children.slice()
      children.splice(childIndex + 1, 0, cloneChild(section.children[childIndex]))
      const sections = doc.sections.slice()
      sections[index] = { ...section, children }
      return { ...doc, sections }
    }
    for (const child of section.children) {
      if (child.type !== 'entry') continue
      const bulletIndex = child.bullets.findIndex((bullet) => bullet.id === id)
      if (bulletIndex < 0) continue
      const bullets = child.bullets.slice()
      bullets.splice(bulletIndex + 1, 0, { ...child.bullets[bulletIndex], id: uid('bullet') })
      return mapChild(doc, child.id, (entry) => (entry.type === 'entry' ? { ...entry, bullets } : entry))
    }
  }
  return doc
}

export function deleteBlock(doc: Document, id: string): Document {
  if (id === doc.header.id) return doc
  if (doc.sections.some((section) => section.id === id)) {
    return { ...doc, sections: doc.sections.filter((section) => section.id !== id) }
  }
  let changed = false
  const sections = doc.sections.map((section) => {
    if (section.children.some((child) => child.id === id)) {
      changed = true
      return { ...section, children: section.children.filter((child) => child.id !== id) }
    }
    let childChanged = false
    const children = section.children.map((child) => {
      if (child.type !== 'entry' || !child.bullets.some((bullet) => bullet.id === id)) return child
      childChanged = true
      return { ...child, bullets: child.bullets.filter((bullet) => bullet.id !== id) }
    })
    if (!childChanged) return section
    changed = true
    return { ...section, children }
  })
  return changed ? { ...doc, sections } : doc
}

type ChildLocation = {
  section: SectionBlock
  sectionIndex: number
  child: SectionChild
  childIndex: number
}

function locateChild(doc: Document, id: string): ChildLocation | null {
  for (let sectionIndex = 0; sectionIndex < doc.sections.length; sectionIndex += 1) {
    const section = doc.sections[sectionIndex]
    const childIndex = section.children.findIndex((child) => child.id === id)
    if (childIndex >= 0) {
      return { section, sectionIndex, child: section.children[childIndex], childIndex }
    }
  }
  return null
}

function relocateEntry(
  doc: Document,
  from: ChildLocation,
  toSectionId: string,
  toIndex: number,
): Document {
  if (from.child.type !== 'entry') return doc
  const moving = from.child
  const removed = doc.sections.map((section) =>
    section.id === from.section.id
      ? { ...section, children: section.children.filter((_, index) => index !== from.childIndex) }
      : section,
  )
  const sections = removed.map((section) => {
    if (section.id !== toSectionId) return section
    const children = section.children.slice()
    const index = Math.max(0, Math.min(toIndex, children.length))
    children.splice(index, 0, moving)
    return { ...section, children }
  })
  return { ...doc, sections }
}

function reorderWithin(doc: Document, sectionId: string, from: number, to: number): Document {
  return mapSection(doc, sectionId, (section) => ({
    ...section,
    children: arrayMove(section.children, from, to),
  }))
}

function mapSection(
  doc: Document,
  sectionId: string,
  mapper: (section: SectionBlock) => SectionBlock,
): Document {
  let changed = false
  const sections = doc.sections.map((section) => {
    if (section.id !== sectionId) return section
    const next = mapper(section)
    if (next !== section) changed = true
    return next
  })
  return changed ? { ...doc, sections } : doc
}

function mapChild(
  doc: Document,
  blockId: string,
  mapper: (child: SectionChild) => SectionChild,
): Document {
  let changed = false
  const sections = doc.sections.map((section) => {
    let childChanged = false
    const children = section.children.map((child) => {
      if (child.id !== blockId) return child
      const next = mapper(child)
      if (next !== child) childChanged = true
      return next
    })
    if (!childChanged) return section
    changed = true
    return { ...section, children }
  })
  return changed ? { ...doc, sections } : doc
}

function withChips(line: LineBlock, chips: ChipBlock[]): LineBlock {
  return { ...line, chips, rest: chips.map((chip) => chip.text).join(line.chipJoin ?? ', ') }
}

function mapLines(doc: Document, mapper: (line: LineBlock) => LineBlock): Document {
  let changed = false
  const sections = doc.sections.map((section) => {
    let childChanged = false
    const children = section.children.map((child) => {
      if (child.type !== 'line') return child
      const next = mapper(child)
      if (next !== child) childChanged = true
      return next
    })
    if (!childChanged) return section
    changed = true
    return { ...section, children }
  })
  return changed ? { ...doc, sections } : doc
}

function mapEntries(doc: Document, mapper: (entry: EntryBlock) => EntryBlock): Document {
  let changed = false
  const sections = doc.sections.map((section) => {
    let childChanged = false
    const children = section.children.map((child) => {
      if (child.type !== 'entry') return child
      const next = mapper(child)
      if (next !== child) childChanged = true
      return next
    })
    if (!childChanged) return section
    changed = true
    return { ...section, children }
  })
  return changed ? { ...doc, sections } : doc
}

function arrayMove<T>(items: readonly T[], from: number, to: number): T[] {
  const next = items.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function shapePromptSection(section: SectionBlock, prompts: SectionPrompts): SectionBlock {
  if (section.children.length !== 1) return section
  const child = section.children[0]
  if (!child) return section
  if (prompts.kind === 'skills' && child.type === 'line' && !child.lead && !child.rest && !child.chips) {
    const chips = (prompts.chips ?? []).map(() => ({ id: uid('chip'), text: '' }))
    return { ...section, children: [{ ...child, chips, chipJoin: ' | ', rest: '' }] }
  }
  if ((prompts.kind === 'experience' || prompts.kind === 'projects') && child.type === 'entry') {
    if (child.lead || child.rest || child.bullets.length !== 1 || child.bullets[0]?.text) return section
    const bullets = (prompts.bullets ?? []).map(() => ({ id: uid('bullet'), text: '' }))
    return { ...section, children: [{ ...child, bullets }] }
  }
  if (prompts.kind === 'signature' && child.type === 'paragraph' && !child.text) {
    const count = Math.max(prompts.paragraphs?.length ?? 1, 1)
    return { ...section, children: Array.from({ length: count }, () => blankChild('paragraph')) }
  }
  return section
}

function blankChild(type: 'paragraph' | 'line' | 'entry'): ParagraphBlock | LineBlock | EntryBlock {
  if (type === 'paragraph') return { id: uid('paragraph'), type: 'paragraph', text: '' }
  if (type === 'line') return { id: uid('line'), type: 'line', lead: '', rest: '' }
  return { id: uid('entry'), type: 'entry', lead: '', rest: '', bullets: [{ id: uid('bullet'), text: '' }] }
}

function cloneSection(section: SectionBlock): SectionBlock {
  return { ...section, id: uid('section'), children: section.children.map(cloneChild) }
}

function cloneChild(child: SectionChild): SectionChild {
  if (child.type === 'entry') {
    return {
      ...child,
      id: uid('entry'),
      bullets: child.bullets.map((bullet) => ({ ...bullet, id: uid('bullet') })),
    }
  }
  if (child.type === 'line') {
    return {
      ...child,
      id: uid('line'),
      chips: child.chips?.map((chip) => ({ ...chip, id: uid('chip') })),
    }
  }
  return { ...child, id: uid('paragraph') }
}

function uid(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`
}

