import { describe, expect, it } from 'vitest'
import { createDraftDocument, updateBullet, updateParagraph } from './document'
import { applyWriting, writingNotes } from './writing'

describe('writing notes', () => {
  it('flags grammar and wording in a point, and applies the rewrite', () => {
    const draft = createDraftDocument([{ title: 'Experience:', child: 'entry' }])
    const entry = draft.sections[0]?.children[0]
    if (entry?.type !== 'entry') throw new Error('missing entry')
    const bulletId = entry.bullets[0]?.id
    if (!bulletId) throw new Error('missing bullet')
    const doc = updateBullet(draft, bulletId, 'I worked on  the the launch')
    const notes = writingNotes(doc)
    expect(notes.map((note) => note.title)).toEqual([
      'Extra spaces',
      'Repeated word',
      'Lead with the verb',
      'Say what changed',
    ])
    const spacing = notes[0]
    if (!spacing) throw new Error('missing note')
    const next = applyWriting(doc, spacing)
    const updated = next.sections[0]?.children[0]
    if (updated?.type !== 'entry') throw new Error('missing entry')
    expect(updated.bullets[0]?.text).toBe('I worked on the the launch')
  })

  it('suggests a or an and a capital letter', () => {
    const draft = createDraftDocument([{ title: 'Summary:', child: 'paragraph' }])
    const paragraph = draft.sections[0]?.children[0]
    if (paragraph?.type !== 'paragraph') throw new Error('missing paragraph')
    const doc = updateParagraph(draft, paragraph.id, 'a engineer who ships careful work')
    const notes = writingNotes(doc)
    expect(notes.some((note) => note.title === 'A or an' && note.after === 'an engineer who ships careful work')).toBe(true)
    expect(notes.some((note) => note.title === 'Start with a capital')).toBe(true)
  })

  it('leaves a clean skill label alone', () => {
    const draft = createDraftDocument([{ title: 'Skills:', child: 'line' }])
    const line = draft.sections[0]?.children[0]
    if (line?.type !== 'line' || !line.chips?.[0]) throw new Error('missing chip')
    const doc = updateParagraph(draft, 'missing', 'Python')
    expect(writingNotes({ ...doc, header: { ...doc.header, name: 'Ada Lovelace' } }).filter((note) => note.spot.scope === 'name')).toEqual([])
    expect(writingNotes(doc).every((note) => note.spot.scope !== 'chip' || note.before !== 'Python')).toBe(true)
    expect(line.chips[0].text).toBe('')
  })
})
