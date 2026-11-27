import { useState } from 'react'
import { defaultTemplateName, isUnsaved, type LibraryBlock } from '../../model/library'
import type { Document, EntryBlock, LineBlock, SectionBlock, SectionChild } from '../../model/types'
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
  onUpdateTemplate: (id: string, block: LibraryBlock) => void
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
  onUpdateTemplate,
  onDeleteTemplate,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null)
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
        <h3>Copied bubbles</h3>
        {templates.length === 0 ? (
          <p className="library-empty">Copy a bubble, then paste it into another draft. You can edit the copy here first.</p>
        ) : (
          <ul className="library-list">
            {templates.map((template) => {
              const editing = editingId === template.id
              return (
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
                    Paste
                  </button>
                  <button
                    type="button"
                    aria-pressed={editing}
                    data-testid={`edit-template-${template.id}`}
                    onClick={() => setEditingId(editing ? null : template.id)}
                  >
                    Edit
                  </button>
                  <button type="button" className="ghost" onClick={() => onDeleteTemplate(template.id)}>
                    Delete
                  </button>
                  {editing ? (
                    <TemplateEditor block={template.block} onChange={(block) => onUpdateTemplate(template.id, block)} />
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </aside>
  )
}

function kindLabel(type: BlockTemplate['block']['type']): string {
  if (type === 'header') return 'Header'
  if (type === 'section') return 'Section'
  if (type === 'paragraph') return 'Paragraph'
  if (type === 'line') return 'Line'
  return 'Entry'
}

function TemplateEditor({ block, onChange }: { block: LibraryBlock; onChange: (block: LibraryBlock) => void }) {
  if (block.type === 'header') {
    return (
      <div className="library-edit">
        <EditorField label="Name" value={block.name} onChange={(name) => onChange({ ...block, name })} />
        <EditorField label="Contact" value={block.contact} onChange={(contact) => onChange({ ...block, contact })} />
        <EditorField label="Links" value={block.links} onChange={(links) => onChange({ ...block, links })} />
      </div>
    )
  }
  if (block.type === 'paragraph') {
    return (
      <div className="library-edit">
        <EditorField label="Text" value={block.text} onChange={(text) => onChange({ ...block, text })} />
      </div>
    )
  }
  if (block.type === 'line') return <LineEditor line={block} onChange={onChange} />
  if (block.type === 'entry') return <EntryEditor entry={block} onChange={onChange} />
  return <SectionEditor section={block} onChange={onChange} />
}

function SectionEditor({ section, onChange }: { section: SectionBlock; onChange: (block: LibraryBlock) => void }) {
  return (
    <div className="library-edit">
      <EditorField label="Title" value={section.title} onChange={(title) => onChange({ ...section, title })} />
      {section.children.map((child) => (
        <TemplateEditor
          key={child.id}
          block={child}
          onChange={(next) =>
            onChange({
              ...section,
              children: section.children.map((item) => (item.id === child.id ? (next as SectionChild) : item)),
            })
          }
        />
      ))}
    </div>
  )
}

function LineEditor({ line, onChange }: { line: LineBlock; onChange: (block: LibraryBlock) => void }) {
  return (
    <div className="library-edit">
      <EditorField label="Label" value={line.lead} onChange={(lead) => onChange({ ...line, lead })} />
      {line.chips && line.chips.length > 0 ? (
        line.chips.map((chip) => (
          <EditorField
            key={chip.id}
            label="Item"
            value={chip.text}
            onChange={(text) => {
              const chips = line.chips?.map((item) => (item.id === chip.id ? { ...item, text } : item)) ?? []
              onChange({ ...line, chips, rest: chips.map((item) => item.text).join(line.chipJoin ?? ', ') })
            }}
          />
        ))
      ) : (
        <EditorField label="Text" value={line.rest} onChange={(rest) => onChange({ ...line, rest })} />
      )}
    </div>
  )
}

function EntryEditor({ entry, onChange }: { entry: EntryBlock; onChange: (block: LibraryBlock) => void }) {
  return (
    <div className="library-edit">
      <EditorField label="Title" value={entry.lead} onChange={(lead) => onChange({ ...entry, lead })} />
      <EditorField label="Detail" value={entry.rest} onChange={(rest) => onChange({ ...entry, rest })} />
      <EditorField
        label="Lines"
        value={entry.bullets.map((bullet) => bullet.text).join('\n')}
        multiline
        onChange={(text) => onChange({ ...entry, bullets: textToBullets(text, entry) })}
      />
    </div>
  )
}

function textToBullets(text: string, entry: EntryBlock): EntryBlock['bullets'] {
  return text.split('\n').map((line, index) => {
    const existing = entry.bullets[index]
    return existing ? { ...existing, text: line } : { id: crypto.randomUUID(), text: line }
  })
}

function EditorField({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  multiline?: boolean
}) {
  const shared = {
    'aria-label': label,
    value,
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  }
  return (
    <label>
      <span>{label}</span>
      {multiline ? <textarea {...shared} rows={3} /> : <input {...shared} />}
    </label>
  )
}
