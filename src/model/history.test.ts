import { describe, expect, it } from 'vitest'
import { addSection, updateBullet } from './document'
import { commitHistory, createHistory, redoHistory, undoHistory, type DraftSnapshot } from './history'
import type { Document } from './types'

function base(): Document {
  return {
    header: { id: 'header', type: 'header', name: '', contact: '', links: '' },
    sections: [
      {
        id: 'sec',
        type: 'section',
        title: 'Section:',
        children: [
          {
            id: 'entry',
            type: 'entry',
            lead: 'Role',
            rest: '',
            bullets: [{ id: 'bullet', text: 'Original' }],
          },
        ],
      },
    ],
  }
}

function snapshot(doc = base()): DraftSnapshot {
  return { doc }
}

function bulletText(doc: DraftSnapshot): string | undefined {
  const section = doc.doc.sections[0]
  const entry = section?.children[0]
  if (!entry || entry.type !== 'entry') throw new Error('expected entry')
  return entry.bullets[0]?.text
}

describe('revert and redo', () => {
  it('restores the previous document, then reapplies the edit', () => {
    const start = createHistory(snapshot(), 0)
    const edited = commitHistory(start, snapshot(updateBullet(start.present.doc, 'bullet', 'Changed')), 1000)
    const reverted = undoHistory(edited)
    expect(bulletText(reverted.present)).toBe('Original')
    expect(reverted.future).toHaveLength(1)
    const redone = redoHistory(reverted)
    expect(bulletText(redone.present)).toBe('Changed')
    expect(redone.future).toHaveLength(0)
  })

  it('groups a burst of text edits into one revert', () => {
    const start = createHistory(snapshot(), 0)
    const first = commitHistory(start, snapshot(updateBullet(start.present.doc, 'bullet', 'A')), 1000)
    const second = commitHistory(first, snapshot(updateBullet(first.present.doc, 'bullet', 'AB')), 1400)
    expect(second.past).toHaveLength(1)
    expect(undoHistory(second).present.doc).toBe(start.present.doc)
  })

  it('keeps a structural change as its own step', () => {
    const start = createHistory(snapshot(), 0)
    const typed = commitHistory(start, snapshot(updateBullet(start.present.doc, 'bullet', 'A')), 1000)
    const added = commitHistory(typed, snapshot(addSection(typed.present.doc)), 1100)
    expect(added.past).toHaveLength(2)
    expect(undoHistory(added).present.doc.sections).toHaveLength(typed.present.doc.sections.length)
  })

  it('drops redo history after a new edit', () => {
    const start = createHistory(snapshot(), 0)
    const edited = commitHistory(start, snapshot(updateBullet(start.present.doc, 'bullet', 'A')), 1000)
    const reverted = undoHistory(edited)
    const next = commitHistory(reverted, snapshot(updateBullet(reverted.present.doc, 'bullet', 'B')), 3000)
    expect(next.future).toHaveLength(0)
    expect(undoHistory(next).present.doc).toBe(start.present.doc)
  })
})
