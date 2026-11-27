export type PageRegion = 'header' | 'body' | 'footer'

export type HeaderBlock = {
  id: string
  type: 'header'
  name: string
  contact: string
  links: string
  region?: PageRegion
}

export type ParagraphBlock = {
  id: string
  type: 'paragraph'
  text: string
}

export type ChipBlock = {
  id: string
  text: string
}

export type LineBlock = {
  id: string
  type: 'line'
  lead: string
  rest: string
  chips?: ChipBlock[]
  chipJoin?: string
}

export type BulletBlock = {
  id: string
  text: string
}

export type EntryBlock = {
  id: string
  type: 'entry'
  lead: string
  rest: string
  bullets: BulletBlock[]
}

export type SectionChild = ParagraphBlock | LineBlock | EntryBlock

export type SignatureMark = {
  kind: 'photo' | 'signature'
  src: string
  x?: number
  y?: number
}

export type SectionBlock = {
  id: string
  type: 'section'
  title: string
  children: SectionChild[]
  region?: PageRegion
  mark?: SignatureMark
}

export type Document = {
  header: HeaderBlock
  sections: SectionBlock[]
}

export type DragKind = 'section' | 'entry' | 'line' | 'paragraph' | 'bullet' | 'chip' | 'section-body'

export type Spacing = 'template' | 'compact'
