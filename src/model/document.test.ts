import { describe, expect, it } from 'vitest'
import {
  addSection,
  createBlankDocument,
  createDraftDocument,
  deleteBlock,
  duplicateBlock,
  moveChild,
  reorderBullets,
  reorderChips,
  reorderSections,
  setPageRegion,
  setSectionMark,
  updateBullet,
  withPromptBlocks,
} from './document'
import type { Document, EntryBlock, LineBlock, SectionBlock } from './types'

function sample(): Document {
  return {
    header: { id: 'header', type: 'header', name: 'Title', contact: 'City | name@example.com', links: 'https://example.com' },
    sections: [
      {
        id: 'sec-summary',
        type: 'section',
        title: 'Summary:',
        children: [{ id: 'para-summary', type: 'paragraph', text: 'Opening paragraph.' }],
      },
      {
        id: 'sec-skills',
        type: 'section',
        title: 'Skills:',
        children: [
          {
            id: 'line-languages',
            type: 'line',
            lead: 'Languages: ',
            rest: 'Alpha, Beta, Gamma',
            chipJoin: ', ',
            chips: [
              { id: 'chip-alpha', text: 'Alpha' },
              { id: 'chip-beta', text: 'Beta' },
              { id: 'chip-gamma', text: 'Gamma' },
            ],
          },
        ],
      },
      {
        id: 'sec-projects',
        type: 'section',
        title: 'Projects:',
        children: [
          {
            id: 'entry-project',
            type: 'entry',
            lead: 'Project ',
            rest: '| 2024',
            bullets: [{ id: 'bullet-project', text: 'Shipped a small tool.' }],
          },
        ],
      },
      {
        id: 'sec-work',
        type: 'section',
        title: 'Work:',
        children: [
          {
            id: 'entry-one',
            type: 'entry',
            lead: 'Role one ',
            rest: '| Office',
            bullets: [
              { id: 'bullet-a', text: 'First point' },
              { id: 'bullet-b', text: 'Second point' },
              { id: 'bullet-c', text: 'Third point' },
            ],
          },
          {
            id: 'entry-two',
            type: 'entry',
            lead: 'Role two ',
            rest: '| Office',
            bullets: [{ id: 'bullet-d', text: 'Fourth point' }],
          },
        ],
      },
    ],
  }
}

function section(doc: Document, id: string): SectionBlock {
  const found = doc.sections.find((item) => item.id === id)
  if (!found) throw new Error(`Missing section ${id}`)
  return found
}

function entry(doc: Document, id: string): EntryBlock {
  for (const item of doc.sections) {
    const child = item.children.find((candidate) => candidate.id === id)
    if (child?.type === 'entry') return child
  }
  throw new Error(`Missing entry ${id}`)
}

function untouchedSections(before: Document, after: Document, changedIds: readonly string[]) {
  expect(after.header).toBe(before.header)
  for (const item of before.sections) {
    if (changedIds.includes(item.id)) continue
    expect(after.sections.find((candidate) => candidate.id === item.id)).toBe(item)
  }
}

describe('blank document', () => {
  it('builds a draft from the sections you choose', () => {
    const doc = createDraftDocument([
      { title: 'Summary:', child: 'paragraph' },
      { title: 'Experience:', child: 'entry' },
    ])
    expect(doc.header.name).toBe('')
    expect(doc.sections.map((section) => section.title)).toEqual(['Summary:', 'Experience:'])
    expect(doc.sections[0]?.children[0]).toMatchObject({ type: 'paragraph', text: '' })
    expect(doc.sections[1]?.children[0]).toMatchObject({ type: 'entry', lead: '', rest: '' })
    expect(doc.sections[0]?.id).not.toBe(doc.sections[1]?.id)
  })

  it('starts empty and does not share state between copies', () => {
    const doc = createBlankDocument()
    expect(doc.header.name).toBe('')
    expect(doc.header.contact).toBe('')
    expect(doc.header.links).toBe('')
    expect(doc.sections).toEqual([])
    const other = createBlankDocument()
    expect(other).toEqual(doc)
    expect(other).not.toBe(doc)
    other.header.name = 'Changed'
    expect(createBlankDocument().header.name).toBe('')
  })

  it('adds empty sortable suggestions for summary, skills, experience, and projects', () => {
    const doc = createDraftDocument([
      { title: 'Summary:', child: 'paragraph' },
      { title: 'Skills:', child: 'line' },
      { title: 'Experience:', child: 'entry' },
      { title: 'Projects:', child: 'entry' },
      { title: 'Education:', child: 'line' },
    ])
    const skills = doc.sections[1]?.children[0]
    const experience = doc.sections[2]?.children[0]
    const projects = doc.sections[3]?.children[0]
    const education = doc.sections[4]?.children[0]
    expect(skills?.type).toBe('line')
    if (skills?.type === 'line') expect(skills.chips?.map((chip) => chip.text)).toEqual(['', '', ''])
    if (experience?.type === 'entry') expect(experience.bullets).toHaveLength(3)
    if (projects?.type === 'entry') expect(projects.bullets.every((bullet) => bullet.text === '')).toBe(true)
    if (education?.type === 'line') expect(education.chips).toBeUndefined()
    const filled = withPromptBlocks(doc)
    expect(filled).toBe(doc)
  })

  it('splits a signature into a closing and a name', () => {
    const doc = createDraftDocument([{ title: 'Signature:', child: 'paragraph' }])
    expect(doc.sections[0]?.children).toHaveLength(2)
    expect(doc.sections[0]?.children.every((child) => child.type === 'paragraph' && child.text === '')).toBe(true)
  })

  it('stores a photo or signature on the signature section', () => {
    const doc = createDraftDocument([{ title: 'Signature:', child: 'paragraph' }])
    const id = doc.sections[0]?.id
    if (!id) throw new Error('missing signature')
    const mark = { kind: 'signature' as const, src: 'data:image/png;base64,aaaa' }
    const next = setSectionMark(doc, id, mark)
    expect(next.sections[0]?.mark).toEqual(mark)
    expect(doc.sections[0]?.mark).toBeUndefined()
    expect(setSectionMark(next, id, null).sections[0]?.mark).toBeUndefined()
  })
})

describe('reordering', () => {
  it('reorders a section without copying the others', () => {
    const doc = sample()
    const next = reorderSections(doc, 'sec-work', 'sec-summary')
    expect(next.sections.map((item) => item.id)).toEqual(['sec-work', 'sec-summary', 'sec-skills', 'sec-projects'])
    for (const item of doc.sections) {
      expect(next.sections.find((candidate) => candidate.id === item.id)).toBe(item)
    }
  })

  it('reorders an entry within a section', () => {
    const doc = sample()
    const next = moveChild(doc, 'entry-two', 'entry-one')
    expect(section(next, 'sec-work').children.map((child) => child.id)).toEqual(['entry-two', 'entry-one'])
    expect(section(next, 'sec-work').children[0]).toBe(entry(doc, 'entry-two'))
    untouchedSections(doc, next, ['sec-work'])
  })

  it('reorders a bullet inside its entry', () => {
    const doc = sample()
    const next = reorderBullets(doc, 'bullet-c', 'bullet-a')
    expect(entry(next, 'entry-one').bullets.map((bullet) => bullet.id)).toEqual(['bullet-c', 'bullet-a', 'bullet-b'])
    expect(entry(next, 'entry-one').bullets[1]).toBe(entry(doc, 'entry-one').bullets[0])
    untouchedSections(doc, next, ['sec-work'])
  })

  it('moves an entry into another section', () => {
    const doc = sample()
    const project = entry(doc, 'entry-project')
    const next = moveChild(doc, 'entry-project', 'entry-one')
    expect(section(next, 'sec-projects').children).toEqual([])
    expect(section(next, 'sec-work').children.map((child) => child.id)).toEqual(['entry-project', 'entry-one', 'entry-two'])
    expect(section(next, 'sec-work').children[0]).toBe(project)
  })

  it('appends an entry when it is dropped on another section', () => {
    const doc = sample()
    const next = moveChild(doc, 'entry-project', 'body:sec-work')
    expect(section(next, 'sec-work').children.at(-1)?.id).toBe('entry-project')
  })

  it('keeps lines inside their section', () => {
    const doc = sample()
    expect(moveChild(doc, 'line-languages', 'entry-project')).toBe(doc)
    expect(moveChild(doc, 'line-languages', 'body:sec-projects')).toBe(doc)
  })
})

describe('document changes', () => {
  it('duplicates an entry with new ids and the same wording', () => {
    const doc = sample()
    const next = duplicateBlock(doc, 'entry-project')
    const children = section(next, 'sec-projects').children
    expect(children[0].id).toBe('entry-project')
    expect(children[1].id).not.toBe('entry-project')
    if (children[0].type !== 'entry' || children[1].type !== 'entry') throw new Error('expected entries')
    expect(children[1].lead).toBe(children[0].lead)
    expect(children[1].bullets[0].text).toBe(children[0].bullets[0].text)
    expect(children[1].bullets[0].id).not.toBe(children[0].bullets[0].id)
  })

  it('deletes a section and refuses to delete the header', () => {
    const doc = sample()
    expect(deleteBlock(doc, 'header')).toBe(doc)
    const next = deleteBlock(doc, 'sec-skills')
    expect(next.sections.map((item) => item.id)).not.toContain('sec-skills')
    expect(next.header).toBe(doc.header)
  })

  it('places a bubble in the header or footer and keeps the others in the body', () => {
    const doc = sample()
    const next = setPageRegion(doc, 'sec-summary', 'footer')
    expect(next.sections.map((item) => item.id)).toEqual(doc.sections.map((item) => item.id))
    expect(next.sections[0]?.region).toBe('footer')
    expect(next.sections[1]).toBe(doc.sections[1])
    const header = setPageRegion(next, 'header', 'body')
    expect(header.header.region).toBe('body')
    expect(setPageRegion(header, 'header', 'body')).toBe(header)
  })

  it('adds a section at the end of a blank document', () => {
    const next = addSection(createBlankDocument())
    expect(next.sections).toHaveLength(1)
    expect(next.sections[0]?.title).toBe('New section:')
    expect(next.sections[0]?.region).toBe('body')
    expect(next.sections[0]?.children).toHaveLength(1)
    expect(next.sections[0]?.children[0]).toMatchObject({ type: 'paragraph', text: '' })
  })

  it('adds a section into the footer when that region is chosen', () => {
    const next = addSection(createBlankDocument(), 'footer')
    expect(next.sections[0]?.region).toBe('footer')
  })

  it('edits a bullet without changing a fresh blank document', () => {
    const edited = updateBullet(sample(), 'bullet-b', 'Changed')
    expect(entry(edited, 'entry-one').bullets[1].text).toBe('Changed')
    expect(createBlankDocument().sections).toEqual([])
  })
})

describe('chips inside a line', () => {
  it('moves one item before another inside the same line', () => {
    const doc = sample()
    const next = reorderChips(doc, 'chip-beta', 'chip-alpha')
    const line = section(next, 'sec-skills').children[0]
    if (!line || line.type !== 'line') throw new Error('expected line')
    expect(line.chips?.map((chip) => chip.text)).toEqual(['Beta', 'Alpha', 'Gamma'])
    expect(line.rest).toBe('Beta, Alpha, Gamma')
    const original = section(doc, 'sec-skills').children[0] as LineBlock
    expect(line.chips?.[2]).toBe(original.chips?.[2])
    untouchedSections(doc, next, ['sec-skills'])
  })
})
