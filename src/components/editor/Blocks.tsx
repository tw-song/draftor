// dnd-kit returns callback refs beside ref objects. This file never reads ref.current while rendering.
/* oxlint-disable react/refs */
import type { DraggableAttributes, DraggableSyntheticListeners } from '@dnd-kit/core'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import {
  addBullet,
  addChip,
  addChild,
  deleteBlock,
  deleteChip,
  duplicateBlock,
  pageRegion,
  setPageRegion,
  updateBullet,
  updateChip,
  updateEntry,
  updateHeader,
  updateLine,
  updateParagraph,
  updateSectionTitle,
} from '../../model/document'
import type { ChipBlock, Document, DragKind, EntryBlock, LineBlock, PageRegion, ParagraphBlock, SectionBlock, SectionChild } from '../../model/types'
import { joinPipe, replacePipe, splitPipe } from '../../model/pipe'
import { promptsForTitle, type SectionPrompts } from '../../template/prompts'
import { EditableText } from './EditableText'
import { SignatureMarkEditor } from './SignatureMark'

type Change = (doc: Document) => void

type DragHandle = {
  attributes: DraggableAttributes
  listeners: DraggableSyntheticListeners
  setActivatorNodeRef: (element: HTMLElement | null) => void
}

export function HeaderView({
  doc,
  onChange,
  onSaveTemplate,
}: {
  doc: Document
  onChange: Change
  onSaveTemplate: (blockId: string) => void
}) {
  const { header } = doc
  return (
    <header className="header block prompt">
      <div className="tools">
        <PlaceSelect
          label="header"
          blockId={header.id}
          value={pageRegion(header, 'header')}
          onChange={(region) => onChange(setPageRegion(doc, header.id, region))}
        />
        <ToolButton label="Copy header" title="Copy this bubble to the library" testId={`save-template-${header.id}`} wide onClick={() => onSaveTemplate(header.id)}>
          Copy
        </ToolButton>
      </div>
      <EditableText
        label="Title"
        placeholder="Name"
        testId="field-header-name"
        className="bold center"
        value={header.name}
        onChange={(name) => onChange(updateHeader(doc, { name }))}
      />
      <PipeLine
        label="Contact"
        placeholder="City, State | Phone | Email"
        value={header.contact}
        emphasize={(part) => !isLink(part)}
        onChange={(contact) => onChange(updateHeader(doc, { contact }))}
      />
      <PipeLine
        label="URL"
        placeholder="LinkedIn | URL"
        value={header.links}
        emphasize={() => false}
        link
        onChange={(links) => onChange(updateHeader(doc, { links }))}
      />
    </header>
  )
}

export function SectionView({
  section,
  doc,
  onChange,
  onSaveTemplate,
}: {
  section: SectionBlock
  doc: Document
  onChange: Change
  onSaveTemplate: (blockId: string) => void
}) {
  const sortable = useSortable({ id: section.id, data: { type: 'section' satisfies DragKind } })
  const body = useDroppable({
    id: `body:${section.id}`,
    data: { type: 'section-body' satisfies DragKind, sectionId: section.id },
  })
  const label = section.title || 'section'
  const prompts = promptsForTitle(section.title)

  return (
    <section
      ref={sortable.setNodeRef}
      style={dragStyle(sortable.transform, sortable.transition, sortable.isDragging)}
      className="section block prompt"
      data-testid={`section-${section.id}`}
    >
      <Tools
        blockId={section.id}
        label={label}
        drag={sortable}
        onDuplicate={() => onChange(duplicateBlock(doc, section.id))}
        onDelete={() => onChange(deleteBlock(doc, section.id))}
        onSave={() => onSaveTemplate(section.id)}
        place={
          <PlaceSelect
            label={label}
            blockId={section.id}
            value={pageRegion(section, 'body')}
            onChange={(region) => onChange(setPageRegion(doc, section.id, region))}
          />
        }
        extra={
          <>
            <ToolButton
              label={`Add paragraph to ${label}`}
              title="Add paragraph"
              labeled
              onClick={() => onChange(addChild(doc, section.id, 'paragraph'))}
            >
              <ParagraphIcon />
              Paragraph
            </ToolButton>
            <ToolButton label={`Add line to ${label}`} title="Add line" labeled onClick={() => onChange(addChild(doc, section.id, 'line'))}>
              <LineIcon />
              Line
            </ToolButton>
            <ToolButton
              label={`Add entry to ${label}`}
              title="Add entry"
              labeled
              onClick={() => onChange(addChild(doc, section.id, 'entry'))}
            >
              <EntryIcon />
              Entry
            </ToolButton>
          </>
        }
      />
      <div className="section-title">
        <EditableText
          label={`${label} heading`}
          testId={`field-${section.id}`}
          className="bold"
          value={section.title}
          onChange={(title) => onChange(updateSectionTitle(doc, section.id, title))}
        />
      </div>
      {prompts?.hint ? <p className="section-hint">{prompts.hint}</p> : null}
      <div ref={body.setNodeRef} className="section-body">
        <SortableContext items={section.children.map((child) => child.id)} strategy={verticalListSortingStrategy}>
          {(prompts?.kind === 'signature' ? section.children.slice(0, 1) : section.children).map((child, index) => (
            <ChildView
              key={child.id}
              child={child}
              promptIndex={index}
              sectionId={section.id}
              prompts={prompts}
              doc={doc}
              onChange={onChange}
              onSaveTemplate={onSaveTemplate}
            />
          ))}
          {prompts?.kind === 'signature' ? <SignatureMarkEditor section={section} doc={doc} onChange={onChange} /> : null}
          {prompts?.kind === 'signature'
            ? section.children.slice(1).map((child, index) => (
                <ChildView
                  key={child.id}
                  child={child}
                  promptIndex={index + 1}
                  sectionId={section.id}
                  prompts={prompts}
                  doc={doc}
                  onChange={onChange}
                  onSaveTemplate={onSaveTemplate}
                />
              ))
            : null}
        </SortableContext>
      </div>
    </section>
  )
}

function ChildView({
  child,
  promptIndex,
  sectionId,
  prompts,
  doc,
  onChange,
  onSaveTemplate,
}: {
  child: SectionChild
  promptIndex: number
  sectionId: string
  prompts: SectionPrompts | null
  doc: Document
  onChange: Change
  onSaveTemplate: (blockId: string) => void
}) {
  if (child.type === 'paragraph') {
    return (
      <ParagraphView
        paragraph={child}
        sectionId={sectionId}
        placeholder={prompts?.paragraphs?.[promptIndex] ?? prompts?.paragraph}
        doc={doc}
        onChange={onChange}
        onSaveTemplate={onSaveTemplate}
      />
    )
  }
  if (child.type === 'line') {
    return (
      <LineView
        line={child}
        sectionId={sectionId}
        prompts={prompts}
        doc={doc}
        onChange={onChange}
        onSaveTemplate={onSaveTemplate}
      />
    )
  }
  return (
    <EntryView
      entry={child}
      sectionId={sectionId}
      prompts={prompts}
      doc={doc}
      onChange={onChange}
      onSaveTemplate={onSaveTemplate}
    />
  )
}

function ParagraphView({
  paragraph,
  sectionId,
  placeholder,
  doc,
  onChange,
  onSaveTemplate,
}: {
  paragraph: ParagraphBlock
  sectionId: string
  placeholder?: string
  doc: Document
  onChange: Change
  onSaveTemplate: (blockId: string) => void
}) {
  const sortable = useSortable({
    id: paragraph.id,
    data: { type: 'paragraph' satisfies DragKind, sectionId },
  })
  return (
    <div
      ref={sortable.setNodeRef}
      style={dragStyle(sortable.transform, sortable.transition, sortable.isDragging)}
      className="block prompt nested"
      data-testid={`block-${paragraph.id}`}
    >
      <Tools
        blockId={paragraph.id}
        label="paragraph"
        drag={sortable}
        onDuplicate={() => onChange(duplicateBlock(doc, paragraph.id))}
        onDelete={() => onChange(deleteBlock(doc, paragraph.id))}
        onSave={() => onSaveTemplate(paragraph.id)}
      />
      <EditableText
        label="Paragraph"
        placeholder={placeholder}
        testId={`field-${paragraph.id}`}
        value={paragraph.text}
        onChange={(text) => onChange(updateParagraph(doc, paragraph.id, text))}
      />
    </div>
  )
}

function LineView({
  line,
  sectionId,
  prompts,
  doc,
  onChange,
  onSaveTemplate,
}: {
  line: LineBlock
  sectionId: string
  prompts: SectionPrompts | null
  doc: Document
  onChange: Change
  onSaveTemplate: (blockId: string) => void
}) {
  const sortable = useSortable({
    id: line.id,
    data: { type: 'line' satisfies DragKind, sectionId },
  })
  return (
    <div
      ref={sortable.setNodeRef}
      style={dragStyle(sortable.transform, sortable.transition, sortable.isDragging)}
      className="block prompt nested"
      data-testid={`block-${line.id}`}
    >
      <Tools
        blockId={line.id}
        label="line"
        drag={sortable}
        onDuplicate={() => onChange(duplicateBlock(doc, line.id))}
        onDelete={() => onChange(deleteBlock(doc, line.id))}
        onSave={() => onSaveTemplate(line.id)}
        extra={
          line.chips ? (
            <ToolButton label={`Add item to ${line.lead || 'line'}`} onClick={() => onChange(addChip(doc, line.id))}>
              +
            </ToolButton>
          ) : null
        }
      />
      <div className="prompt-body">
        <EditableText
          label="Line label"
          placeholder={prompts?.lineLead}
          className="lead"
          value={line.lead}
          onChange={(lead) => onChange(updateLine(doc, line.id, { lead }))}
        />
        {line.chips && line.chips.length > 0 ? (
          <SortableContext items={line.chips.map((chip) => chip.id)} strategy={verticalListSortingStrategy}>
            <div className="chip-stack">
              {line.chips.map((chip, index) => (
                <ChipView
                  key={chip.id}
                  chip={chip}
                  lineId={line.id}
                  placeholder={prompts?.chips?.[index] ?? (prompts ? 'Another matching skill' : undefined)}
                  doc={doc}
                  onChange={onChange}
                />
              ))}
            </div>
          </SortableContext>
        ) : (
          <EditableText
            label="Line text"
            placeholder={prompts?.lineRest}
            value={line.rest}
            onChange={(rest) => onChange(updateLine(doc, line.id, { rest }))}
          />
        )}
      </div>
    </div>
  )
}

function ChipView({
  chip,
  lineId,
  placeholder,
  doc,
  onChange,
}: {
  chip: ChipBlock
  lineId: string
  placeholder?: string
  doc: Document
  onChange: Change
}) {
  const sortable = useSortable({
    id: chip.id,
    data: { type: 'chip' satisfies DragKind, lineId },
  })
  return (
    <div
      ref={sortable.setNodeRef}
      style={dragStyle(sortable.transform, sortable.transition, sortable.isDragging)}
      className="block prompt chip"
      data-testid={`block-${chip.id}`}
    >
      <Tools
        blockId={chip.id}
        label={chip.text || 'item'}
        drag={sortable}
        onDelete={() => onChange(deleteChip(doc, chip.id))}
      />
      <EditableText
        label={chip.text || placeholder || 'Item'}
        placeholder={placeholder}
        testId={`field-${chip.id}`}
        value={chip.text}
        onChange={(text) => onChange(updateChip(doc, chip.id, text))}
      />
    </div>
  )
}

function EntryView({
  entry,
  sectionId,
  prompts,
  doc,
  onChange,
  onSaveTemplate,
}: {
  entry: EntryBlock
  sectionId: string
  prompts: SectionPrompts | null
  doc: Document
  onChange: Change
  onSaveTemplate: (blockId: string) => void
}) {
  const sortable = useSortable({
    id: entry.id,
    data: { type: 'entry' satisfies DragKind, sectionId },
  })
  const label = `${entry.lead}${entry.rest}`.trim() || 'entry'
  return (
    <div
      ref={sortable.setNodeRef}
      style={dragStyle(sortable.transform, sortable.transition, sortable.isDragging)}
      className="entry block prompt nested"
      data-testid={`block-${entry.id}`}
    >
      <Tools
        blockId={entry.id}
        label={label}
        drag={sortable}
        onDuplicate={() => onChange(duplicateBlock(doc, entry.id))}
        onDelete={() => onChange(deleteBlock(doc, entry.id))}
        onSave={() => onSaveTemplate(entry.id)}
        extra={
          <ToolButton label={`Add bullet to ${label}`} onClick={() => onChange(addBullet(doc, entry.id))}>
            +•
          </ToolButton>
        }
      />
      <p className="pair">
        <EditableText
          label={`${label} title`}
          placeholder={prompts?.entryLead}
          className="lead"
          value={entry.lead}
          onChange={(lead) => onChange(updateEntry(doc, entry.id, { lead }))}
        />
        <EditableText
          label={`${label} details`}
          placeholder={prompts?.entryRest}
          className="rest"
          value={entry.rest}
          onChange={(rest) => onChange(updateEntry(doc, entry.id, { rest }))}
        />
      </p>
      <ul className="bullets">
        <SortableContext items={entry.bullets.map((bullet) => bullet.id)} strategy={verticalListSortingStrategy}>
          {entry.bullets.map((bullet, index) => (
            <BulletView
              key={bullet.id}
              entryId={entry.id}
              bulletId={bullet.id}
              text={bullet.text}
              placeholder={prompts?.bullets?.[index] ?? (prompts ? 'Another short result' : undefined)}
              doc={doc}
              onChange={onChange}
            />
          ))}
        </SortableContext>
      </ul>
    </div>
  )
}

function BulletView({
  entryId,
  bulletId,
  text,
  placeholder,
  doc,
  onChange,
}: {
  entryId: string
  bulletId: string
  text: string
  placeholder?: string
  doc: Document
  onChange: Change
}) {
  const sortable = useSortable({
    id: bulletId,
    data: { type: 'bullet' satisfies DragKind, entryId },
  })
  return (
    <li
      ref={sortable.setNodeRef}
      style={dragStyle(sortable.transform, sortable.transition, sortable.isDragging)}
      className="block prompt nested"
      data-testid={`block-${bulletId}`}
    >
      <Tools
        blockId={bulletId}
        label="bullet"
        drag={sortable}
        onDuplicate={() => onChange(duplicateBlock(doc, bulletId))}
        onDelete={() => onChange(deleteBlock(doc, bulletId))}
      />
      <EditableText
        label="Bullet"
        placeholder={placeholder}
        testId={`field-${bulletId}`}
        value={text}
        onChange={(next) => onChange(updateBullet(doc, bulletId, next))}
      />
    </li>
  )
}

function Tools({
  blockId,
  label,
  drag,
  onDuplicate,
  onDelete,
  onSave,
  place,
  extra,
}: {
  blockId: string
  label: string
  drag: {
    attributes: DraggableAttributes
    listeners: DraggableSyntheticListeners
    setActivatorNodeRef: (element: HTMLElement | null) => void
  }
  onDuplicate?: () => void
  onDelete: () => void
  onSave?: () => void
  place?: ReactNode
  extra?: ReactNode
}) {
  const handle: DragHandle = drag
  return (
    <div className="tools">
      <button
        type="button"
        className="tool drag"
        aria-label={`Drag ${label}`}
        data-testid={`drag-${blockId}`}
        ref={handle.setActivatorNodeRef}
        {...handle.attributes}
        {...handle.listeners}
      >
        <GripIcon />
      </button>
      {place}
      {extra}
      {onSave ? (
        <ToolButton label={`Copy ${label}`} title="Copy this bubble to the library" testId={`save-template-${blockId}`} wide onClick={onSave}>
          Copy
        </ToolButton>
      ) : null}
      {onDuplicate ? (
        <ToolButton label={`Duplicate ${label}`} onClick={onDuplicate}>
          ⧉
        </ToolButton>
      ) : null}
      <ToolButton label={`Delete ${label}`} onClick={onDelete}>
        ×
      </ToolButton>
    </div>
  )
}

function PlaceSelect({
  label,
  blockId,
  value,
  onChange,
}: {
  label: string
  blockId: string
  value: PageRegion
  onChange: (region: PageRegion) => void
}) {
  return (
    <select
      className="place-select"
      aria-label={`Place ${label}`}
      data-testid={`place-${blockId}`}
      value={value}
      onChange={(event) => {
        const next = event.target.value
        if (next === 'header' || next === 'body' || next === 'footer') onChange(next)
      }}
    >
      <option value="header">Header</option>
      <option value="body">Body</option>
      <option value="footer">Footer</option>
    </select>
  )
}

function ToolButton({
  label,
  onClick,
  children,
  testId,
  title,
  wide = false,
  labeled = false,
}: {
  label: string
  onClick: () => void
  children: ReactNode
  testId?: string
  title?: string
  wide?: boolean
  labeled?: boolean
}) {
  const className = ['tool', wide || labeled ? 'wide' : '', labeled ? 'labeled' : ''].filter(Boolean).join(' ')
  return (
    <button type="button" className={className} aria-label={label} title={title} data-testid={testId} onClick={onClick}>
      {children}
    </button>
  )
}

function PipeLine({
  value,
  onChange,
  label,
  emphasize,
  link = false,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  emphasize: (part: string) => boolean
  link?: boolean
  placeholder?: string
}) {
  const rows = value === '' ? [['']] : value.split('\n').map((row) => row.split(' | '))
  const rootRef = useRef<HTMLDivElement>(null)
  const pendingRef = useRef<{ index: number; caret: number } | null>(null)

  useLayoutEffect(() => {
    const pending = pendingRef.current
    if (!pending || !rootRef.current) return
    pendingRef.current = null
    const field = rootRef.current.querySelectorAll('textarea')[pending.index]
    if (!(field instanceof HTMLTextAreaElement)) return
    field.focus()
    const caret = Math.max(0, Math.min(pending.caret, field.value.length))
    field.setSelectionRange(caret, caret)
  }, [value])

  function commit(next: { value: string; focusIndex: number; caret: number }) {
    pendingRef.current = { index: next.focusIndex, caret: next.caret }
    onChange(next.value)
  }

  return (
    <div className="pipe-line" ref={rootRef}>
      {rows.map((row, rowIndex) => (
        <div className="pipe-row" key={`${label}-row-${rowIndex}`}>
          {row.map((part, col) => {
            const index = cellIndex(rows, rowIndex, col)
            const alone = rows.length === 1 && row.length === 1 && part === ''
            return (
              <span className="pipe-part" key={`${label}-${index}`}>
                <EditableText
                  label={`${label} ${index + 1}`}
                  placeholder={alone ? placeholder : part === '' ? 'Add another' : undefined}
                  className={[emphasize(part) ? 'bold' : '', link || isLink(part) ? 'link' : ''].filter(Boolean).join(' ')}
                  value={part}
                  onKeyDown={(event) => {
                    const caret = event.currentTarget.selectionStart ?? part.length
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      commit(splitPipe(value, index, caret, 'below'))
                      return
                    }
                    if (event.key === 'Tab' && !event.shiftKey) {
                      event.preventDefault()
                      commit(splitPipe(value, index, caret, 'right'))
                      return
                    }
                    if (event.key === 'Backspace' && caret === 0 && event.currentTarget.selectionEnd === 0) {
                      const joined = joinPipe(value, index)
                      if (!joined) return
                      event.preventDefault()
                      commit(joined)
                    }
                  }}
                  onChange={(next) => {
                    const replaced = replacePipe(value, index, next)
                    if (next.includes('\n')) commit(replaced)
                    else onChange(replaced.value)
                  }}
                />
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}

function cellIndex(rows: string[][], rowIndex: number, col: number) {
  let index = col
  for (let current = 0; current < rowIndex; current += 1) index += rows[current].length
  return index
}

function GripIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="3.5" cy="2.5" r="1" fill="currentColor" />
      <circle cx="8.5" cy="2.5" r="1" fill="currentColor" />
      <circle cx="3.5" cy="6" r="1" fill="currentColor" />
      <circle cx="8.5" cy="6" r="1" fill="currentColor" />
      <circle cx="3.5" cy="9.5" r="1" fill="currentColor" />
      <circle cx="8.5" cy="9.5" r="1" fill="currentColor" />
    </svg>
  )
}

function ParagraphIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M1.5 3h11M1.5 7h11M1.5 11h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function LineIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M1.5 7h11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function EntryIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="2.2" cy="3.2" r="1.15" fill="currentColor" />
      <path d="M5 3.2h7.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="2.2" cy="7" r="1.15" fill="currentColor" />
      <path d="M5 7h7.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="2.2" cy="10.8" r="1.15" fill="currentColor" />
      <path d="M5 10.8h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

function dragStyle(
  transform: { x: number; y: number; scaleX: number; scaleY: number } | null,
  transition: string | undefined,
  isDragging: boolean,
): CSSProperties {
  return {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : undefined,
  }
}

function isLink(part: string): boolean {
  return part.includes('@') || part.startsWith('http://') || part.startsWith('https://')
}
