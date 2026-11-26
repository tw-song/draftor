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
import { pageRegion } from '../../model/document'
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
          empty={regionIsEmpty(doc, 'header') ? 'Choose Header on a bubble to put it here.' : null}
        >
          {pageRegion(doc.header, 'header') === 'header' ? <HeaderView doc={doc} onChange={onChange} /> : null}
          <SectionList region="header" doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
        </RegionFrame>
        <RegionFrame
          region="body"
          hint="Flows down the page."
          empty={regionIsEmpty(doc, 'body') ? 'Add a section, then fill it with paragraphs, lines, or entries.' : null}
        >
          {pageRegion(doc.header, 'header') === 'body' ? <HeaderView doc={doc} onChange={onChange} /> : null}
          <SectionList region="body" doc={doc} onChange={onChange} onSaveTemplate={onSaveTemplate} />
        </RegionFrame>
        <RegionFrame
          region="footer"
          hint="Repeats at the bottom of each page."
          empty={regionIsEmpty(doc, 'footer') ? 'Choose Footer on a bubble to put it here.' : null}
        >
          {pageRegion(doc.header, 'header') === 'footer' ? <HeaderView doc={doc} onChange={onChange} /> : null}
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
  children,
}: {
  region: PageRegion
  hint: string
  empty: string | null
  children: ReactNode
}) {
  return (
    <div className={`region region-${region}`} data-testid={`region-${region}`}>
      <p className="region-label">{region === 'header' ? 'Header' : region === 'footer' ? 'Footer' : 'Body'}</p>
      <p className="region-hint">{hint}</p>
      {children}
      {empty ? <p className="region-empty">{empty}</p> : null}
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
