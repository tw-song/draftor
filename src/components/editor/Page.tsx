import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import { SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import type { ReactNode } from 'react'
import { collisionDetection, documentAfterDrag } from './drag'
import { addSection, pageRegion } from '../../model/document'
import type { Document, PageRegion } from '../../model/types'
import { HeaderView, SectionView } from './Blocks'

type Props = {
  doc: Document
  onChange: (doc: Document) => void
  onSaveTemplate: (blockId: string) => void
}

export function Page({ doc, onChange, onSaveTemplate }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  function onDragEnd(event: DragEndEvent) {
    onChange(documentAfterDrag(doc, event))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragEnd={onDragEnd}>
      <div className="stack" data-testid="stack">
        <RegionFrame
          region="header"
          hint="Repeats at the top of each page."
          empty={regionIsEmpty(doc, 'header')}
          onAdd={() => onChange(addSection(doc, 'header'))}
        >
          {pageRegion(doc.header, 'header') === 'header' ? (
            <HeaderView doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
          ) : null}
          <SectionList region="header" doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
        </RegionFrame>
        <RegionFrame
          region="body"
          hint="Flows down the page."
          empty={regionIsEmpty(doc, 'body')}
          onAdd={() => onChange(addSection(doc, 'body'))}
        >
          {pageRegion(doc.header, 'header') === 'body' ? (
            <HeaderView doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
          ) : null}
          <SectionList region="body" doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
        </RegionFrame>
        <RegionFrame
          region="footer"
          hint="Repeats at the bottom of each page."
          empty={regionIsEmpty(doc, 'footer')}
          onAdd={() => onChange(addSection(doc, 'footer'))}
        >
          {pageRegion(doc.header, 'header') === 'footer' ? (
            <HeaderView doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
          ) : null}
          <SectionList region="footer" doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
        </RegionFrame>
      </div>
    </DndContext>
  )
}

function RegionFrame({
  region,
  hint,
  empty,
  onAdd,
  children,
}: {
  region: PageRegion
  hint: string
  empty: boolean
  onAdd: () => void
  children: ReactNode
}) {
  const name = region === 'header' ? 'Header' : region === 'footer' ? 'Footer' : 'Body'
  const addLabel = `Add a bubble to the ${name.toLowerCase()}`
  return (
    <div
      className={empty ? `region region-${region} is-empty` : `region region-${region}`}
      data-testid={`region-${region}`}
      role={empty ? 'button' : undefined}
      tabIndex={empty ? 0 : undefined}
      aria-label={empty ? addLabel : undefined}
      onClick={empty ? onAdd : undefined}
      onKeyDown={
        empty
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onAdd()
              }
            }
          : undefined
      }
    >
      <p className="region-label">{name}</p>
      <p className="region-hint">{hint}</p>
      {children}
      {empty ? (
        <span className="region-add" data-testid={`add-bubble-${region}`}>
          <span aria-hidden="true">+</span>
          Add a bubble
        </span>
      ) : (
        <button type="button" className="region-add" data-testid={`add-bubble-${region}`} aria-label={addLabel} onClick={onAdd}>
          <span aria-hidden="true">+</span>
          Add a bubble
        </button>
      )}
    </div>
  )
}

function regionIsEmpty(doc: Document, region: PageRegion): boolean {
  if (pageRegion(doc.header, 'header') === region) return false
  return !doc.sections.some((section) => pageRegion(section, 'body') === region)
}

function SectionList({
  region,
  doc,
  onChange,
  onSaveTemplate,
}: {
  region: PageRegion
  doc: Document
  onChange: (doc: Document) => void
  onSaveTemplate: (blockId: string) => void
}) {
  const sections = doc.sections.filter((section) => pageRegion(section, 'body') === region)
  return (
    <SortableContext items={sections.map((section) => section.id)} strategy={verticalListSortingStrategy}>
      {sections.map((section) => (
        <SectionView key={section.id} section={section} doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
      ))}
    </SortableContext>
  )
}
