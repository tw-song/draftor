import type { Document, SectionChild } from './types'

export type DraftSnapshot = {
  doc: Document
}

export type HistoryState = {
  past: DraftSnapshot[]
  present: DraftSnapshot
  future: DraftSnapshot[]
  lastCommitAt: number
}

const LIMIT = 100
const TEXT_WINDOW_MS = 800

export function createHistory(present: DraftSnapshot, now = 0): HistoryState {
  return { past: [], present, future: [], lastCommitAt: now }
}

export function commitHistory(state: HistoryState, next: DraftSnapshot, now: number): HistoryState {
  if (sameSnapshot(state.present, next)) return state
  const coalesce =
    now - state.lastCommitAt < TEXT_WINDOW_MS &&
    state.past.length > 0 &&
    structureKey(state.present.doc) === structureKey(next.doc)
  if (coalesce) {
    return { ...state, present: next, future: [], lastCommitAt: now }
  }
  return {
    past: [...state.past, state.present].slice(-LIMIT),
    present: next,
    future: [],
    lastCommitAt: now,
  }
}

export function undoHistory(state: HistoryState): HistoryState {
  const previous = state.past.at(-1)
  if (!previous) return state
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
    lastCommitAt: 0,
  }
}

export function redoHistory(state: HistoryState): HistoryState {
  const next = state.future[0]
  if (!next) return state
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
    lastCommitAt: 0,
  }
}

function sameSnapshot(a: DraftSnapshot, b: DraftSnapshot): boolean {
  return a.doc === b.doc
}

function structureKey(doc: Document): string {
  const parts = [doc.header.id]
  for (const section of doc.sections) {
    parts.push(section.id)
    for (const child of section.children) parts.push(child.id, ...childIds(child))
  }
  return parts.join('\n')
}

function childIds(child: SectionChild): string[] {
  if (child.type === 'entry') return child.bullets.map((bullet) => bullet.id)
  if (child.type === 'line' && child.chips) return child.chips.map((chip) => chip.id)
  return []
}
