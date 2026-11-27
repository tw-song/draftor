import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { lineDisplayRest, pageRegion } from '../../model/document'
import { signaturePlace } from '../../model/signaturePlace'
import { pageDoesNotFit } from '../../model/fit'
import { smallerFontSize } from '../../model/font'
import type { WritingNote } from '../../model/writing'
import type { Document, PageRegion, SectionBlock, SectionChild, Spacing } from '../../model/types'
import { WritingNotes } from './WritingNotes'

const PAGE_PX = 11 * 96

export type PageFit = {
  bands: { header: number; footer: number; body: number }
  tooBig: boolean
  smaller: number | null
  size: number
  onUseSize: (size: number) => void
}

type Props = {
  doc: Document
  spacing: Spacing
  hidden: boolean
  fit: PageFit
  onHide: () => void
  onApplyNote: (note: WritingNote) => void
}

export function DocumentFit({
  doc,
  spacing,
  size,
  fontStamp,
  onUseSize,
  children,
}: {
  doc: Document
  spacing: Spacing
  size: number
  fontStamp: string
  onUseSize: (size: number) => void
  children: (fit: PageFit) => ReactNode
}) {
  const headerRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [bands, setBands] = useState({ header: 0, footer: 0, body: 0 })

  useLayoutEffect(() => {
    const update = () => {
      setBands({
        header: headerRef.current?.offsetHeight ?? 0,
        footer: footerRef.current?.offsetHeight ?? 0,
        body: bodyRef.current?.scrollHeight ?? 0,
      })
    }
    update()
    const observer = new ResizeObserver(update)
    for (const element of [headerRef.current, footerRef.current, bodyRef.current]) {
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [doc, spacing, fontStamp])

  const fit: PageFit = {
    bands,
    tooBig: pageDoesNotFit({ spacing, header: bands.header, footer: bands.footer, body: bands.body }),
    smaller: smallerFontSize(size),
    size,
    onUseSize,
  }

  return (
    <>
      <div className="measure" aria-hidden="true">
        <div ref={headerRef} className={bandClass(doc, 'header')} data-spacing={spacing}>
          <PreviewRegion doc={doc} region="header" />
        </div>
        <div ref={bodyRef} className="measure-body resume" data-spacing={spacing}>
          <PreviewRegion doc={doc} region="body" />
        </div>
        <div ref={footerRef} className={bandClass(doc, 'footer')} data-spacing={spacing}>
          <PreviewRegion doc={doc} region="footer" />
        </div>
      </div>
      {children(fit)}
    </>
  )
}

export function FitFlag({ fit }: { fit: PageFit }) {
  if (!fit.tooBig) return null
  const next = fit.smaller
  return (
    <section className="fit-flag" data-testid="fit-flag" aria-label="Page fit">
      <p className="writing-kicker">Fit</p>
      <h2>{next ? `Use ${next} pt` : 'Shorten this draft'}</h2>
      <p>
        {next
          ? `${fit.size} pt is too large for this page. ${next} pt is the next size used for a resume or cover letter.`
          : `${fit.size} pt is the smallest size for a resume or cover letter. Shorten the draft so it fits on the page.`}
      </p>
      {next ? (
        <button type="button" data-testid="use-smaller-size" onClick={() => fit.onUseSize(next)}>
          Use {next} pt
        </button>
      ) : null}
    </section>
  )
}

export function ResumePreview({ doc, spacing, hidden, fit, onHide, onApplyNote }: Props) {
  const [expanded, setExpanded] = useState<number | null>(null)
  const bands = fit.bands

  useEffect(() => {
    if (expanded === null) return
    const sheet = document.querySelector(`[data-large-page="${expanded}"]`)
    sheet?.scrollIntoView({ block: 'nearest' })
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setExpanded(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  const minimum = spacing === 'compact' ? 1 : 2
  const bodyViewport = Math.max(96, PAGE_PX - bands.header - bands.footer)
  const pageCount = Math.max(minimum, Math.ceil(bands.body / bodyViewport) || 1)
  const pageLabel = pageCount === 1 ? '1 page' : `${pageCount} pages`

  return (
    <div className={hidden ? 'preview-column is-hidden' : 'preview-column'} data-testid="preview">
      <aside className="preview-window" aria-label="Preview">
        <header className="preview-window-head">
          <h2>Preview</h2>
          <span>{pageLabel}</span>
          <button
            type="button"
            className="preview-close"
            aria-label="Hide preview"
            onClick={() => {
              setExpanded(null)
              onHide()
            }}
          >
            ×
          </button>
        </header>
        <PageSheets doc={doc} spacing={spacing} pageCount={pageCount} bodyViewport={bodyViewport} bands={bands} onOpen={setExpanded} />
      </aside>
      {hidden ? null : <FitFlag fit={fit} />}
      <WritingNotes doc={doc} onApply={onApplyNote} />
      {expanded !== null ? (
        <div className="preview-lightbox" onClick={() => setExpanded(null)}>
          <div
            className="preview-lightbox-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Large preview"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="preview-window-head">
              <h2>Preview</h2>
              <span>{pageLabel}</span>
              <button type="button" className="preview-close" aria-label="Close large preview" onClick={() => setExpanded(null)}>
                ×
              </button>
            </header>
            <PageSheets doc={doc} spacing={spacing} pageCount={pageCount} bodyViewport={bodyViewport} bands={bands} large />
          </div>
        </div>
      ) : null}
    </div>
  )
}

function PageSheets({
  doc,
  spacing,
  pageCount,
  bodyViewport,
  bands,
  onOpen,
  large = false,
}: {
  doc: Document
  spacing: Spacing
  pageCount: number
  bodyViewport: number
  bands: { header: number; footer: number }
  onOpen?: (index: number) => void
  large?: boolean
}) {
  return (
    <div className="page-stack">
      {Array.from({ length: pageCount }, (_, index) => {
        const page = (
          <article className="paper" data-spacing={spacing} data-testid={large ? undefined : index === 0 ? 'paper' : `paper-${index + 1}`}>
            <div className={bandClass(doc, 'header')} data-spacing={spacing} style={{ height: bands.header }}>
              <PreviewRegion doc={doc} region="header" />
            </div>
            <div className="paper-viewport" style={{ height: bodyViewport }}>
              <div className="paper-shift resume" data-spacing={spacing} style={{ transform: `translateY(-${index * bodyViewport}px)` }}>
                <PreviewRegion doc={doc} region="body" />
              </div>
            </div>
            <div className={bandClass(doc, 'footer')} data-spacing={spacing} style={{ height: bands.footer }}>
              <PreviewRegion doc={doc} region="footer" />
            </div>
          </article>
        )
        return (
          <div className="preview-sheet" key={index} data-large-page={large ? index : undefined}>
            {onOpen ? (
              <button type="button" className="preview-thumb" aria-label={`Enlarge page ${index + 1}`} onClick={() => onOpen(index)}>
                {page}
              </button>
            ) : (
              <div className="preview-thumb">{page}</div>
            )}
            <p className="preview-sheet-label">
              Page {index + 1} of {pageCount}
            </p>
          </div>
        )
      })}
    </div>
  )
}

function bandClass(doc: Document, region: PageRegion): string {
  const side = region === 'footer' ? 'is-footer' : 'is-header'
  if (!regionHasPageContent(doc, region)) return `page-band is-margin ${side}`
  return `page-band ${side} resume`
}

function regionHasPageContent(doc: Document, region: PageRegion): boolean {
  if (pageRegion(doc.header, 'header') === region) {
    if (doc.header.name.trim() || doc.header.contact.trim() || doc.header.links.trim()) return true
  }
  return doc.sections.some((section) => pageRegion(section, 'body') === region)
}

function PreviewRegion({ doc, region }: { doc: Document; region: PageRegion }) {
  const sections = doc.sections.filter((section) => pageRegion(section, 'body') === region)
  const showHeader = pageRegion(doc.header, 'header') === region
  return (
    <>
      {showHeader && (doc.header.name || doc.header.contact || doc.header.links) ? (
        <header className="resume-header">
          {doc.header.name ? <p className="resume-name">{doc.header.name}</p> : null}
          {doc.header.contact ? <p className="resume-lines">{doc.header.contact}</p> : null}
          {doc.header.links ? <p className="resume-links resume-lines">{doc.header.links}</p> : null}
        </header>
      ) : null}
      {sections.map((section) => (
        <section key={section.id}>
          <h2>{section.title}</h2>
          {section.children.map((child, index) => (
            <PreviewChild key={child.id} child={child} mark={index === 0 ? section.mark : undefined} />
          ))}
          {section.children.length === 0 && section.mark ? <MarkImage mark={section.mark} /> : null}
        </section>
      ))}
    </>
  )
}

function PreviewChild({ child, mark }: { child: SectionChild; mark?: SectionBlock['mark'] }) {
  const image = mark ? <MarkImage mark={mark} /> : null
  if (child.type === 'paragraph') {
    return (
      <>
        <p>{child.text}</p>
        {image}
      </>
    )
  }
  if (child.type === 'line') {
    return (
      <>
        <p>
          <strong>{child.lead}</strong>
          {lineDisplayRest(child)}
        </p>
        {image}
      </>
    )
  }
  return (
    <>
      <div className="resume-entry">
        <p>
          <strong>{child.lead}</strong>
          {child.rest}
        </p>
        {child.bullets.some((bullet) => bullet.text.trim()) ? (
          <ul>
            {child.bullets
              .filter((bullet) => bullet.text.trim())
              .map((bullet) => (
                <li key={bullet.id}>{bullet.text}</li>
              ))}
          </ul>
        ) : null}
      </div>
      {image}
    </>
  )
}

function MarkImage({ mark }: { mark: NonNullable<SectionBlock['mark']> }) {
  if (!mark.src.startsWith('data:image/')) return null
  const place = signaturePlace(mark)
  const x = Math.max(0, place.x)
  const y = Math.max(0, place.y)
  return (
    <span className="signature-slot" style={{ paddingLeft: x, paddingTop: y }}>
      <img className={mark.kind === 'photo' ? 'signature-image is-photo' : 'signature-image'} src={mark.src} alt="" />
    </span>
  )
}
