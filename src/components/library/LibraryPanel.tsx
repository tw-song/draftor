import { defaultTemplateName, isUnsaved } from '../../model/library'
import type { Document } from '../../model/types'
import type { BlockTemplate, DraftTab, SavedDocument } from '../../storage/workspace'

type Props = {
  tabs: readonly DraftTab[]
  saved: readonly SavedDocument[]
  currentId: string
  currentDoc: Document
  templates: readonly BlockTemplate[]
  onRenameTab: (id: string, name: string) => void
  onSelectTab: (id: string) => void
  onNewDraft: () => void
  onOpenSaved: (id: string) => void
  onDeleteSaved: (id: string) => void
  onRenameTemplate: (id: string, name: string) => void
  onInsertTemplate: (template: BlockTemplate) => void
  onDeleteTemplate: (id: string) => void
}

export function LibraryPanel({
  tabs,
  saved,
  currentId,
  currentDoc,
  templates,
  onRenameTab,
  onSelectTab,
  onNewDraft,
  onOpenSaved,
  onDeleteSaved,
  onRenameTemplate,
  onInsertTemplate,
  onDeleteTemplate,
}: Props) {
  return (
    <aside className="library" aria-label="Library" data-testid="library">
      <div className="library-head">
        <h2>Library</h2>
        <p>Open drafts and saved documents stay in this browser.</p>
      </div>
      <section className="library-group">
        <div className="library-group-head">
          <h3>Open drafts</h3>
          <button type="button" data-testid="new-document" onClick={onNewDraft}>
            New
          </button>
        </div>
        <ul className="library-list">
          {tabs.map((tab) => {
            const doc = tab.id === currentId ? currentDoc : tab.doc
            const unsaved = isUnsaved(tab.baseline, doc)
            return (
              <li key={tab.id} className="library-item" data-current={tab.id === currentId ? 'true' : 'false'}>
                <input
                  aria-label={`Draft name ${tab.name || 'Untitled'}`}
                  value={tab.name}
                  onChange={(event) => onRenameTab(tab.id, event.target.value)}
                  onBlur={() => {
                    if (!tab.name.trim()) onRenameTab(tab.id, 'Untitled')
                  }}
                />
                {unsaved ? <span className="library-current">Unsaved</span> : null}
                {tab.id === currentId ? (
                  <span className="library-current">Current</span>
                ) : (
                  <button type="button" data-testid={`open-document-${tab.id}`} onClick={() => onSelectTab(tab.id)}>
                    Open
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>
      <section className="library-group">
        <h3>Saved</h3>
        {saved.length === 0 ? (
          <p className="library-empty">Save a draft to keep a named copy here.</p>
        ) : (
          <ul className="library-list">
            {saved.map((document) => {
              const open = tabs.some((tab) => tab.id === document.id)
              const current = document.id === currentId
              return (
                <li key={document.id} className="library-item">
                  <span>{document.name || 'Untitled'}</span>
                  {current ? (
                    <span className="library-current">Current</span>
                  ) : (
                    <button type="button" data-testid={`open-saved-${document.id}`} onClick={() => onOpenSaved(document.id)}>
                      {open ? 'Open' : 'Reopen'}
                    </button>
                  )}
                  <button type="button" className="ghost" onClick={() => onDeleteSaved(document.id)}>
                    Delete
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <section className="library-group">
        <h3>Block templates</h3>
        {templates.length === 0 ? (
          <p className="library-empty">Save a section, paragraph, line, or entry, then insert it here.</p>
        ) : (
          <ul className="library-list">
            {templates.map((template) => (
              <li key={template.id} className="library-item">
                <span className="library-kind">{kindLabel(template.block.type)}</span>
                <input
                  aria-label={`Template name ${template.name}`}
                  value={template.name}
                  onChange={(event) => onRenameTemplate(template.id, event.target.value)}
                  onBlur={() => {
                    if (!template.name.trim()) onRenameTemplate(template.id, defaultTemplateName(template.block))
                  }}
                />
                <button type="button" data-testid={`insert-template-${template.id}`} onClick={() => onInsertTemplate(template)}>
                  Insert
                </button>
                <button type="button" className="ghost" onClick={() => onDeleteTemplate(template.id)}>
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  )
}

function kindLabel(type: BlockTemplate['block']['type']): string {
  if (type === 'section') return 'Section'
  if (type === 'paragraph') return 'Paragraph'
  if (type === 'line') return 'Line'
  return 'Entry'
}
