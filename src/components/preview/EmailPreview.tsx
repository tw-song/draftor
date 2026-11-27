import { useState, type ReactNode } from 'react'
import { EMAIL_CLIENTS, emailPreviewModel, type EmailClient, type EmailField, type EmailPreviewPart } from '../../model/emailDraft'
import { signaturePlace } from '../../model/signaturePlace'
import type { WritingNote } from '../../model/writing'
import type { Document, SignatureMark } from '../../model/types'
import { WritingNotes } from './WritingNotes'

type Props = {
  doc: Document
  hidden: boolean
  onHide: () => void
  onApplyNote: (note: WritingNote) => void
}

export function EmailPreview({ doc, hidden, onHide, onApplyNote }: Props) {
  const [clientId, setClientId] = useState<EmailClient['id']>('outlook')
  const client = EMAIL_CLIENTS.find((item) => item.id === clientId) ?? EMAIL_CLIENTS[0]
  const mail = emailPreviewModel(doc)

  return (
    <div className={hidden ? 'preview-column is-hidden' : 'preview-column'} data-testid="preview">
      <aside className="preview-window" aria-label="Preview">
        <header className="preview-window-head">
          <h2>Preview</h2>
          <span>{client.name}</span>
          <button type="button" className="preview-close" aria-label="Hide preview" onClick={onHide}>
            ×
          </button>
        </header>
        <div className="mail-clients" role="radiogroup" aria-label="Mail app">
          {EMAIL_CLIENTS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={item.id === client.id}
              data-testid={`mail-preview-${item.id}`}
              onClick={() => setClientId(item.id)}
            >
              {item.name}
            </button>
          ))}
        </div>
        <article className="mail-compose" data-client={client.id} aria-label={`${client.name} draft`}>
          <header className="mail-compose-bar">
            <strong>{client.name}</strong>
            <span>Draft</span>
          </header>
          <div className="mail-fields">
            {client.rows.map((row) => (
              <Field key={row} row={row} mail={mail} />
            ))}
          </div>
          <div className="mail-body">
            {mail.parts.length === 0 ? <p className="mail-blank">Message</p> : mail.parts.map((part, index) => <Part key={index} part={part} />)}
          </div>
        </article>
      </aside>
      {hidden ? null : <WritingNotes doc={doc} onApply={onApplyNote} />}
    </div>
  )
}

function Field({ row, mail }: { row: EmailField; mail: ReturnType<typeof emailPreviewModel> }) {
  if (row === 'from' && !mail.from) return null
  const label = row === 'from' ? 'From' : row === 'to' ? 'To' : row === 'cc' ? 'Cc' : 'Subject'
  const value = row === 'from' ? mail.from : row === 'to' ? mail.to : row === 'subject' ? mail.subject : ''
  return (
    <div className="mail-field">
      <span>{label}</span>
      <p className={value ? undefined : 'is-empty'}>{value}</p>
    </div>
  )
}

function Part({ part }: { part: EmailPreviewPart }) {
  const nodes: ReactNode[] = []
  part.texts.forEach((text, index) => {
    nodes.push(<p key={`text-${index}`}>{text}</p>)
    if (index === 0 && part.mark) nodes.push(<MarkImage key="mark" mark={part.mark} />)
  })
  if (part.texts.length === 0 && part.mark) nodes.push(<MarkImage key="mark" mark={part.mark} />)
  return <>{nodes}</>
}

function MarkImage({ mark }: { mark: SignatureMark }) {
  const place = signaturePlace(mark)
  const x = Math.max(0, place.x)
  const y = Math.max(0, place.y)
  return (
    <span className="signature-slot" style={{ paddingLeft: x, paddingTop: y }}>
      <img className={mark.kind === 'photo' ? 'signature-image is-photo' : 'signature-image'} src={mark.src} alt="" />
    </span>
  )
}
