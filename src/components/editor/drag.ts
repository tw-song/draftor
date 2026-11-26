import { closestCenter, type CollisionDetection, type DragEndEvent } from '@dnd-kit/core'
import { applyDrag } from '../../model/document'
import type { Document, DragKind } from '../../model/types'

export type DragMeta = {
  type: DragKind
  sectionId?: string
  entryId?: string
  lineId?: string
}

function metaOf(data: object | undefined): DragMeta | null {
  if (!data || !('type' in data)) return null
  const type = data.type
  if (
    type !== 'section' &&
    type !== 'entry' &&
    type !== 'line' &&
    type !== 'paragraph' &&
    type !== 'bullet' &&
    type !== 'chip' &&
    type !== 'section-body'
  ) {
    return null
  }
  return data as DragMeta
}

function isChildTarget(type: DragKind): boolean {
  return type === 'entry' || type === 'line' || type === 'paragraph' || type === 'section-body'
}

export const collisionDetection: CollisionDetection = (args) => {
  const active = metaOf(args.active.data.current)
  if (!active) return closestCenter(args)
  return closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter((container) => {
      const data = metaOf(container.data.current)
      if (!data) return false
      if (active.type === 'section') return data.type === 'section'
      if (active.type === 'bullet') return data.type === 'bullet' && data.entryId === active.entryId
      if (active.type === 'chip') return data.type === 'chip' && data.lineId === active.lineId
      if (active.type === 'line' || active.type === 'paragraph') {
        return data.sectionId === active.sectionId && isChildTarget(data.type)
      }
      if (active.type === 'entry') return isChildTarget(data.type)
      return false
    }),
  })
}

export function documentAfterDrag(doc: Document, event: DragEndEvent): Document {
  const { active, over } = event
  if (!over) return doc
  const activeMeta = metaOf(active.data.current)
  const overMeta = metaOf(over.data.current)
  if (!activeMeta || !overMeta) return doc
  return applyDrag(doc, { id: String(active.id), type: activeMeta.type }, { id: String(over.id), type: overMeta.type })
}
