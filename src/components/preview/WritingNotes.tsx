import { useState } from 'react'
import type { Document } from '../../model/types'
import { writingNotes, type WritingNote } from '../../model/writing'

type Props = {
  doc: Document
  onApply: (note: WritingNote) => void
}

export function WritingNotes({ doc, onApply }: Props) {
  const [dismissed, setDismissed] = useState<string[]>([])
  const notes = writingNotes(doc).filter((note) => !dismissed.includes(note.id))
  if (notes.length === 0) return null

  return (
    <section className="writing-notes" aria-label="Recommendations" data-testid="writing-notes">
      <h2>Recommendations</h2>
      <ul>
        {notes.map((note) => (
          <li key={note.id} className="writing-note">
            <p className="writing-kicker">{note.tone === 'grammar' ? 'Grammar' : 'Wording'}</p>
            <h3>{note.title}</h3>
            <p>{note.detail}</p>
            {note.after ? (
              <p className="writing-rewrite">
                <span>{note.before}</span>
                <span aria-hidden="true">→</span>
                <span>{note.after}</span>
              </p>
            ) : null}
            <div className="writing-actions">
              {note.after ? (
                <button type="button" data-testid={`use-note-${note.id}`} onClick={() => onApply(note)}>
                  Use this
                </button>
              ) : null}
              <button type="button" onClick={() => setDismissed((current) => [...current, note.id])}>
                Dismiss
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
