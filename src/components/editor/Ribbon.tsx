import { useEffect, useRef, useState, type ReactNode } from 'react'
import { EMAIL_CLIENTS, type EmailTarget } from '../../model/emailDraft'
import { FONT_SIZES, FONTS, fontFace, type FontChoice } from '../../model/font'
import type { Spacing } from '../../model/types'
import { BrandButton } from '../brand/BrandButton'

export type RibbonTab = 'home' | 'insert' | 'layout' | 'view'

type Props = {
  tab: RibbonTab
  documentName: string
  font: FontChoice
  spacing: Spacing
  libraryOpen: boolean
  showPreview: boolean
  saveDisabled: boolean
  undoDisabled: boolean
  redoDisabled: boolean
  confirmReset: boolean
  onTab: (tab: RibbonTab) => void
  onHome: () => void
  onSave: () => void
  onUndo: () => void
  onRedo: () => void
  onFontFamily: (family: string) => void
  onFontSize: (size: number) => void
  onSpacing: (spacing: Spacing) => void
  onToggleLibrary: () => void
  onTogglePreview: () => void
  onAddSection: () => void
  onAskReset: () => void
  onConfirmReset: () => void
  onCancelReset: () => void
  onPrint: () => void
  emailDraft: boolean
  onDownloadEmail: (target: EmailTarget) => void
}

const TABS: { id: RibbonTab; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'insert', label: 'Insert' },
  { id: 'layout', label: 'Layout' },
  { id: 'view', label: 'View' },
]

export function Ribbon(props: Props) {
  const face = fontFace(props.font.family)
  return (
    <div>
      <header className="titlebar">
        <div className="titlebar-lead">
          <BrandButton className="wordmark" />
          <button type="button" data-testid="go-home" title="Choose a draft" onClick={props.onHome}>
            Home
          </button>
          <button type="button" data-testid="save-draft" title="Save (⌘S)" onClick={props.onSave} disabled={props.saveDisabled}>
            Save
          </button>
          <div className="segment" role="group" aria-label="History">
            <button type="button" data-testid="revert" title="Revert (⌘Z)" onClick={props.onUndo} disabled={props.undoDisabled}>
              Revert
            </button>
            <button type="button" data-testid="redo" title="Redo (⇧⌘Z)" onClick={props.onRedo} disabled={props.redoDisabled}>
              Redo
            </button>
          </div>
        </div>
        <div className="titlebar-name">{props.documentName}</div>
        <div className="titlebar-end">
          {props.emailDraft ? <DraftMenu onDownload={props.onDownloadEmail} /> : null}
          <button type="button" data-testid="print" onClick={props.onPrint}>
            Print
          </button>
        </div>
      </header>
      <div className="ribbon-tabs" role="tablist" aria-label="Ribbon">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`ribbon-${item.id}`}
            data-testid={`ribbon-${item.id}`}
            aria-selected={props.tab === item.id}
            aria-controls="ribbon-panel"
            onClick={() => props.onTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="ribbon-panel" id="ribbon-panel" role="tabpanel" aria-labelledby={`ribbon-${props.tab}`}>
        {props.tab === 'home' ? <HomeTab {...props} faceStack={face.stack} /> : null}
        {props.tab === 'insert' ? (
          <Group label="Sections">
            <button type="button" data-testid="add-section" onClick={props.onAddSection}>
              Add section
            </button>
          </Group>
        ) : null}
        {props.tab === 'layout' ? (
          <Group label="Pages">
            <div className="segment" role="group" aria-label="Page count">
              <button
                type="button"
                data-testid="pages-one"
                aria-pressed={props.spacing === 'compact'}
                onClick={() => props.onSpacing('compact')}
              >
                1 page
              </button>
              <button
                type="button"
                data-testid="pages-more"
                aria-pressed={props.spacing === 'template'}
                onClick={() => props.onSpacing('template')}
              >
                More pages
              </button>
            </div>
          </Group>
        ) : null}
        {props.tab === 'view' ? (
          <Group label="Show">
            <button type="button" data-testid="toggle-library" aria-pressed={props.libraryOpen} onClick={props.onToggleLibrary}>
              {props.libraryOpen ? 'Hide library' : 'Library'}
            </button>
            <button type="button" data-testid="toggle-preview" aria-pressed={props.showPreview} onClick={props.onTogglePreview}>
              {props.showPreview ? 'Hide preview' : 'Show preview'}
            </button>
          </Group>
        ) : null}
      </div>
    </div>
  )
}

function DraftMenu({ onDownload }: { onDownload: (target: EmailTarget) => void }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onPointer(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="draft-menu" ref={menuRef}>
      <button
        type="button"
        data-testid="download-draft"
        aria-expanded={open}
        aria-haspopup="menu"
        title="Download this email as a draft"
        onClick={() => setOpen((current) => !current)}
      >
        Draft
      </button>
      {open ? (
        <div className="draft-menu-panel" role="menu" aria-label="Mail apps">
          {EMAIL_CLIENTS.map((client) => (
            <button
              key={client.id}
              type="button"
              role="menuitem"
              data-testid={`download-${client.id}`}
              title={client.detail}
              onClick={() => {
                setOpen(false)
                onDownload(client.id)
              }}
            >
              <span>{client.name}</span>
              <span>{client.extension}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function HomeTab({ font, faceStack, confirmReset, onFontFamily, onFontSize, onAskReset, onConfirmReset, onCancelReset }: Props & { faceStack: string }) {
  return (
    <>
      <Group label="Font">
        <select
          data-testid="font-family"
          aria-label="Font"
          value={font.family}
          style={{ fontFamily: faceStack }}
          onChange={(event) => onFontFamily(event.target.value)}
        >
          {FONTS.map((item) => (
            <option key={item.id} value={item.id} style={{ fontFamily: item.stack }}>
              {item.label}
            </option>
          ))}
        </select>
        <select
          className="font-size-select"
          data-testid="font-size"
          aria-label="Font size"
          value={font.size}
          onChange={(event) => onFontSize(Number(event.target.value))}
        >
          {FONT_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </Group>
      <Group label="Editing">
        {confirmReset ? (
          <>
            <span className="confirm-copy">Clear this document?</span>
            <button type="button" data-testid="confirm-reset" onClick={onConfirmReset}>
              Confirm reset
            </button>
            <button type="button" className="ghost" onClick={onCancelReset}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" data-testid="reset" onClick={onAskReset}>
            Reset
          </button>
        )}
      </Group>
    </>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="ribbon-group" aria-label={label}>
      <div className="ribbon-controls">{children}</div>
      <span className="ribbon-caption">{label}</span>
    </section>
  )
}
