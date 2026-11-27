import { describe, expect, it } from 'vitest'
import { DRAFT_KINDS } from '../template/drafts'
import { createDraftDocument, updateParagraph } from './document'
import { EMAIL_CLIENTS, emailDraftFile, emailPreviewModel } from './emailDraft'

describe('email draft file', () => {
  it('offers email mass and a cover-letter signature', () => {
    expect(DRAFT_KINDS.find((kind) => kind.id === 'email-mass')?.recommendations.map((item) => item.title)).toEqual([
      'To',
      'Subject',
      'Message',
      'Signature',
    ])
    expect(DRAFT_KINDS.find((kind) => kind.id === 'letter')?.recommendations.at(-1)?.title).toBe('Signature')
  })

  it('downloads an unsent message with the subject, recipients, and signature', () => {
    let doc = createDraftDocument([
      { title: 'To:', child: 'paragraph' },
      { title: 'Subject:', child: 'paragraph' },
      { title: 'Message:', child: 'paragraph' },
      { title: 'Signature:', child: 'paragraph' },
    ])
    doc = {
      ...doc,
      header: { ...doc.header, name: 'Ada Lovelace', contact: 'City | ada@example.com' },
    }
    const to = doc.sections[0]?.children[0]
    const subject = doc.sections[1]?.children[0]
    const message = doc.sections[2]?.children[0]
    const closing = doc.sections[3]?.children[0]
    const signed = doc.sections[3]?.children[1]
    if (!to || !subject || !message || !closing || !signed) throw new Error('missing email blocks')
    doc = updateParagraph(doc, to.id, 'one@example.com, two@example.com')
    doc = updateParagraph(doc, subject.id, 'Hello\r\nBcc: hidden@example.com')
    doc = updateParagraph(doc, message.id, 'The note each person should read')
    doc = updateParagraph(doc, closing.id, 'Sincerely,')
    doc = updateParagraph(doc, signed.id, 'Ada Lovelace')

    const outlook = emailDraftFile(doc, 'Email mass', 'outlook')
    const gmail = emailDraftFile(doc, 'Email mass', 'gmail')
    const icloud = emailDraftFile(doc, 'Email mass', 'icloud')
    const yahoo = emailDraftFile(doc, 'Email mass', 'yahoo')
    const thunderbird = emailDraftFile(doc, 'Email mass', 'thunderbird')
    const aol = emailDraftFile(doc, 'Email mass', 'aol')
    expect(EMAIL_CLIENTS.map((client) => client.name)).toEqual(['Outlook', 'Gmail', 'iCloud', 'Yahoo', 'Thunderbird', 'AOL'])
    expect(outlook.filename).toBe('Email mass - Outlook draft.eml')
    expect(gmail.filename).toBe('Email mass - Gmail draft.eml')
    expect(icloud.filename).toBe('Email mass - iCloud draft.eml')
    expect(yahoo.filename).toBe('Email mass - Yahoo draft.eml')
    expect(thunderbird.filename).toBe('Email mass - Thunderbird draft.eml')
    expect(aol.filename).toBe('Email mass - AOL draft.eml')
    expect(outlook.contents).toContain('X-Unsent: 1\r\n')
    expect(outlook.contents).not.toMatch(/^Date: /m)
    expect(icloud.contents).toContain('X-Unsent: 1\r\n')
    expect(thunderbird.contents).toContain('X-Unsent: 1\r\n')
    expect(gmail.contents).not.toContain('X-Unsent:')
    expect(gmail.contents).toMatch(/^Date: \w{3}, \d{2} \w{3} \d{4} /m)
    expect(gmail.contents).toContain('Message-ID: <')
    expect(yahoo.contents).not.toContain('X-Unsent:')
    expect(aol.contents).toContain('Date: ')
    expect(outlook.contents).toContain('From: Ada Lovelace <ada@example.com>\r\n')
    expect(outlook.contents).toContain('To: one@example.com, two@example.com\r\n')
    expect(outlook.contents).toContain('Subject: Hello Bcc: hidden@example.com\r\n')
    expect(outlook.contents).not.toContain('\r\nBcc:')
    expect(outlook.contents.endsWith('The note each person should read\r\n\r\nSincerely,\r\n\r\nAda Lovelace')).toBe(true)
    expect(gmail.contents).toContain('Subject: Hello Bcc: hidden@example.com\r\n')
    expect(emailPreviewModel(doc)).toMatchObject({
      to: 'one@example.com, two@example.com',
      subject: 'Hello Bcc: hidden@example.com',
      from: 'Ada Lovelace <ada@example.com>',
    })
  })

  it('embeds a created signature image in the draft file', () => {
    let doc = createDraftDocument([{ title: 'Signature:', child: 'paragraph' }])
    const closing = doc.sections[0]?.children[0]
    const signed = doc.sections[0]?.children[1]
    const sectionId = doc.sections[0]?.id
    if (!closing || !signed || !sectionId) throw new Error('missing signature')
    doc = updateParagraph(doc, closing.id, 'Sincerely,')
    doc = updateParagraph(doc, signed.id, 'Ada Lovelace')
    doc = {
      ...doc,
      sections: doc.sections.map((section) =>
        section.id === sectionId
          ? { ...section, mark: { kind: 'signature', src: 'data:image/png;base64,aaaa' } }
          : section,
      ),
    }
    const file = emailDraftFile(doc, 'Email mass', 'outlook')
    expect(file.contents).toContain('Content-Type: image/png')
    expect(file.contents).toContain('Content-Type: multipart/related;')
    expect(file.contents).toContain('Content-ID: <signature-mark>')
    expect(file.contents).toContain('cid:signature-mark')
    expect(file.contents).toContain('aaaa')
    expect(file.contents).toContain('margin:10px 0 0 18px')
    expect(file.contents).toContain('Sincerely,')
    expect(file.contents).toContain('Ada Lovelace')
  })

  it('keeps an uploaded GIF in the email draft', () => {
    const doc = createDraftDocument([{ title: 'Signature:', child: 'paragraph' }])
    const sectionId = doc.sections[0]?.id
    if (!sectionId) throw new Error('missing signature')
    const placed = {
      ...doc,
      sections: doc.sections.map((section) =>
        section.id === sectionId
          ? { ...section, mark: { kind: 'signature' as const, src: 'data:image/gif;base64,R0lGODlh' } }
          : section,
      ),
    }
    const file = emailDraftFile(placed, 'Email mass', 'gmail')
    expect(file.contents).toContain('Content-Type: image/gif')
    expect(file.contents).toContain('R0lGODlh')
  })

  it('uses a chosen slider position in the email draft', () => {
    const doc = createDraftDocument([{ title: 'Signature:', child: 'paragraph' }])
    const sectionId = doc.sections[0]?.id
    if (!sectionId) throw new Error('missing signature')
    const placed = {
      ...doc,
      sections: doc.sections.map((section) =>
        section.id === sectionId
          ? { ...section, mark: { kind: 'signature' as const, src: 'data:image/png;base64,aaaa', x: 48, y: 4 } }
          : section,
      ),
    }
    expect(emailDraftFile(placed, 'Email mass', 'gmail').contents).toContain('margin:4px 0 0 48px')
  })
})