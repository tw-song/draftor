import { isUnsaved } from '../../model/library'
import type { Document } from '../../model/types'
import type { DraftTab } from '../../storage/workspace'

type Props = {
  tabs: readonly DraftTab[]
  currentId: string
  currentDoc: Document
  confirmCloseId: string | null
  onSelect: (id: string) => void
  onNew: () => void
  onRequestClose: (id: string) => void
  onConfirmClose: (id: string) => void
  onCancelClose: () => void
}

export function DraftTabs({
  tabs,
  currentId,
  currentDoc,
  confirmCloseId,
  onSelect,
  onNew,
  onRequestClose,
  onConfirmClose,
  onCancelClose,
}: Props) {
  return (
    <nav className="draft-tabs" aria-label="Open drafts">
      {tabs.map((tab) => {
        const doc = tab.id === currentId ? currentDoc : tab.doc
        const unsaved = isUnsaved(tab.baseline, doc)
        const selected = tab.id === currentId
        const confirming = confirmCloseId === tab.id
        return (
          <div key={tab.id} className="draft-tab" data-selected={selected ? 'true' : 'false'}>
            <button
              type="button"
              role="tab"
              aria-selected={selected}
              data-testid={`tab-${tab.id}`}
              onClick={() => onSelect(tab.id)}
            >
              {unsaved ? <span className="dirty-dot" aria-hidden="true" /> : null}
              <span className="draft-tab-name">{tab.name || 'Untitled'}</span>
              {unsaved ? <span className="visually-hidden">unsaved</span> : null}
            </button>
            {confirming ? (
              <>
                <button type="button" data-testid={`discard-tab-${tab.id}`} onClick={() => onConfirmClose(tab.id)}>
                  Discard
                </button>
                <button type="button" className="ghost" onClick={onCancelClose}>
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="draft-tab-close"
                aria-label={`Close ${tab.name || 'Untitled'}`}
                data-testid={`close-tab-${tab.id}`}
                onClick={() => onRequestClose(tab.id)}
              >
                ×
              </button>
            )}
          </div>
        )
      })}
      <button type="button" className="draft-tab-add" data-testid="new-draft" aria-label="New draft" onClick={onNew}>
        +
      </button>
    </nav>
  )
}
