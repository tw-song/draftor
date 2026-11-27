import { describe, expect, it } from 'vitest'
import { createBlankDocument, insertSavedBlock } from './document'
import { defaultTemplateName, isUnsaved, uniqueName } from './library'
import type { LineBlock, SectionBlock } from './types'

const section: SectionBlock = {
  id: 'sec-skills',
  type: 'section',
  title: 'Skills:',
  children: [
    {
      id: 'line-languages',
      type: 'line',
      lead: 'Languages: ',
      rest: 'Alpha, Beta',
      chipJoin: ', ',
      chips: [
        { id: 'chip-alpha', text: 'Alpha' },
        { id: 'chip-beta', text: 'Beta' },
      ],
    },
  ],
}

describe('block templates', () => {
  it('names a template from the block text', () => {
    expect(defaultTemplateName(section)).toBe('Skills:')
    expect(
      defaultTemplateName({ id: 'header', type: 'header', name: '', contact: 'Seattle | WA', links: '' }),
    ).toBe('Seattle | WA')
    expect(defaultTemplateName({ id: 'p', type: 'paragraph', text: '' })).toBe('Paragraph')
    const long = 'A'.repeat(60)
    expect(defaultTemplateName({ id: 'p', type: 'paragraph', text: long })).toBe(`${'A'.repeat(48)}…`)
  })

  it('inserts a section copy without changing the saved block', () => {
    const next = insertSavedBlock(createBlankDocument(), section)
    expect(next.sections).toHaveLength(1)
    expect(next.sections[0]?.id).not.toBe(section.id)
    expect(next.sections[0]?.title).toBe('Skills:')
    expect(next.sections[0]?.children[0]?.id).not.toBe('line-languages')
    const line = next.sections[0]?.children[0] as LineBlock
    expect(line.chips?.map((chip) => chip.text)).toEqual(['Alpha', 'Beta'])
    expect(line.chips?.[0]?.id).not.toBe('chip-alpha')
    expect(section.children[0]?.id).toBe('line-languages')
  })

  it('pastes a copied header onto the open draft', () => {
    const next = insertSavedBlock(createBlankDocument(), {
      id: 'header-copy',
      type: 'header',
      name: 'Ada Lovelace',
      contact: 'Seattle | WA',
      links: 'https://example.com',
    })
    expect(next.header.id).toBe('header')
    expect(next.header.name).toBe('Ada Lovelace')
    expect(next.header.contact).toBe('Seattle | WA')
    expect(next.header.links).toBe('https://example.com')
  })

  it('inserts a block into the last section, or starts a section when the document is empty', () => {
    const line = section.children[0]
    const empty = insertSavedBlock(createBlankDocument(), line)
    expect(empty.sections[0]?.title).toBe('Section:')
    expect(empty.sections[0]?.children[0]).toMatchObject({ type: 'line', lead: 'Languages: ' })

    const withSection = insertSavedBlock(empty, { id: 'para', type: 'paragraph', text: 'Note' }, 'missing')
    expect(withSection.sections).toHaveLength(1)
    expect(withSection.sections[0]?.children.map((child) => child.type)).toEqual(['line', 'paragraph'])
  })

  it('treats a draft as unsaved until it matches the saved copy', () => {
    const doc = createBlankDocument()
    expect(isUnsaved(null, doc)).toBe(true)
    expect(isUnsaved(doc, doc)).toBe(false)
    expect(isUnsaved(doc, { ...doc, header: { ...doc.header, name: 'Notes' } })).toBe(true)
  })

  it('adds a number when a draft name is already used', () => {
    expect(uniqueName('Untitled', ['Notes'])).toBe('Untitled')
    expect(uniqueName('Untitled', ['Untitled', 'Untitled 2'])).toBe('Untitled 3')
  })
})