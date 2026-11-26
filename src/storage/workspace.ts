import { createBlankDocument } from '../model/document'
import { parseFontChoice, type FontChoice } from '../model/font'
import type { Document, SectionBlock, SectionChild, Spacing } from '../model/types'

const DOC_KEY = 'draftor.document.v2'
const DOCS_KEY = 'draftor.documents.v1'
const TABS_KEY = 'draftor.tabs.v1'
const SAVED_KEY = 'draftor.saved.v1'
const CURRENT_KEY = 'draftor.currentDocument.v1'
const TEMPLATES_KEY = 'draftor.blockTemplates.v1'
const SPACING_KEY = 'draftor.spacing.v1'
const PREVIEW_KEY = 'draftor.preview.v2'
const FONT_KEY = 'draftor.font.v1'
const LEGACY_KEYS = ['draftor.document.v1', 'draftor.dismissed.v1', 'draftor.applied.v1']
const CACHE_NAME = 'draftor-drafts'
const CACHE_URL = 'https://draftor.local/workspace'
const COOKIE_NAME = 'draftor_workspace'

export type SavedDocument = {
  id: string
  name: string
  doc: Document
}

export type DraftTab = {
  id: string
  name: string
  doc: Document
  baseline: Document | null
}

export type BlockTemplate = {
  id: string
  name: string
  block: SectionBlock | SectionChild
}

export type Workspace = {
  tabs: DraftTab[]
  currentId: string
  saved: SavedDocument[]
  templates: BlockTemplate[]
}

function clearLegacyDraft(): void {
  try {
    for (const key of LEGACY_KEYS) localStorage.removeItem(key)
  } catch {
    // Ignore private-mode storage failures.
  }
}

export function hasLocalDraft(): boolean {
  return readJson(TABS_KEY) != null || readJson(DOCS_KEY) != null || readJson(DOC_KEY) != null || readCookieWorkspace() != null
}

export function loadWorkspace(): Workspace {
  clearLegacyDraft()
  const templates = parseTemplates(readJson(TEMPLATES_KEY))
  const rawTabs = readJson(TABS_KEY)
  const currentRaw = readJson(CURRENT_KEY)
  if (Array.isArray(rawTabs)) {
    const storedTabs = parseTabs(rawTabs)
    const savedDocs = parseDocuments(readJson(SAVED_KEY))
    if (storedTabs.length === 0) return { tabs: [], currentId: '', saved: savedDocs, templates }
    return finishWorkspace(storedTabs, savedDocs, currentRaw, templates)
  }
  const fromCookie = readCookieWorkspace()
  if (fromCookie) return { ...fromCookie, templates: fromCookie.templates.length > 0 ? fromCookie.templates : templates }
  const legacyDocs = parseDocuments(readJson(DOCS_KEY))
  if (legacyDocs.length > 0) {
    return finishWorkspace(
      legacyDocs.map((item) => ({ ...item, baseline: structuredClone(item.doc) })),
      legacyDocs,
      currentRaw,
      templates,
    )
  }
  const legacy = parseDocument(readJson(DOC_KEY))
  const doc = legacy ?? createBlankDocument()
  return {
    tabs: [{ id: 'doc-1', name: 'Untitled', doc, baseline: legacy ? structuredClone(doc) : null }],
    currentId: 'doc-1',
    saved: legacy ? [{ id: 'doc-1', name: 'Untitled', doc: structuredClone(doc) }] : [],
    templates,
  }
}

export async function loadCachedWorkspace(): Promise<Workspace | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null
  try {
    const cache = await caches.open(CACHE_NAME)
    const response = await cache.match(CACHE_URL)
    if (!response) return null
    return parseWorkspace(await response.json())
  } catch {
    return null
  }
}

export function saveWorkspace(workspace: Workspace): void {
  writeJson(TABS_KEY, workspace.tabs)
  writeJson(SAVED_KEY, workspace.saved)
  writeJson(CURRENT_KEY, workspace.currentId)
  writeJson(TEMPLATES_KEY, workspace.templates)
  const current = workspace.tabs.find((item) => item.id === workspace.currentId)
  if (current) writeJson(DOC_KEY, current.doc)
  else {
    try {
      localStorage.removeItem(DOC_KEY)
    } catch {
      // Ignore private-mode storage failures.
    }
  }
  writeCookieBackup(workspace)
  void writeCache(workspace)
}

export function loadSpacing(): Spacing {
  const value = readJson(SPACING_KEY)
  return value === 'compact' ? 'compact' : 'template'
}

export function saveSpacing(spacing: Spacing): void {
  writeJson(SPACING_KEY, spacing)
}

export function loadPreview(): boolean {
  return readJson(PREVIEW_KEY) !== false
}

export function savePreview(visible: boolean): void {
  writeJson(PREVIEW_KEY, visible)
}

export function loadFont(): FontChoice {
  return parseFontChoice(readJson(FONT_KEY))
}

export function saveFont(font: FontChoice): void {
  writeJson(FONT_KEY, font)
}

function parseDocument(value: unknown): Document | null {
  if (!isRecord(value) || !isHeader(value.header) || !Array.isArray(value.sections)) return null
  if (!value.sections.every(isSection)) return null
  return value as Document
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore quota and private-mode failures. The draft still works in memory.
  }
}

function finishWorkspace(
  tabs: DraftTab[],
  saved: SavedDocument[],
  currentRaw: unknown,
  templates: BlockTemplate[],
): Workspace {
  const currentId = typeof currentRaw === 'string' && tabs.some((item) => item.id === currentRaw) ? currentRaw : tabs[0].id
  return { tabs, currentId, saved, templates }
}

function parseWorkspace(value: unknown): Workspace | null {
  if (!isRecord(value)) return null
  const tabs = parseTabs(value.tabs)
  if (tabs.length === 0) return null
  const saved = parseDocuments(value.saved)
  const templates = parseTemplates(value.templates)
  return finishWorkspace(tabs, saved, value.currentId, templates)
}

function parseTabs(value: unknown): DraftTab[] {
  if (!Array.isArray(value)) return []
  const tabs: DraftTab[] = []
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') continue
    const doc = parseDocument(item.doc)
    if (!doc) continue
    const baseline = item.baseline === null ? null : parseDocument(item.baseline)
    tabs.push({ id: item.id, name: item.name, doc, baseline })
  }
  return tabs
}

function readCookieWorkspace(): Workspace | null {
  if (typeof document === 'undefined') return null
  const parts = document.cookie.split('; ')
  const raw = parts.find((part) => part.startsWith(`${COOKIE_NAME}=`))
  if (!raw) return null
  try {
    return parseWorkspace(JSON.parse(decodeURIComponent(raw.slice(COOKIE_NAME.length + 1))))
  } catch {
    return null
  }
}

function writeCookieBackup(workspace: Workspace): void {
  if (typeof document === 'undefined') return
  const json = JSON.stringify(workspace)
  if (encodeURIComponent(json).length > 3500) {
    document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; samesite=lax`
    return
  }
  document.cookie = `${COOKIE_NAME}=${encodeURIComponent(json)}; path=/; max-age=31536000; samesite=lax`
}

async function writeCache(workspace: Workspace): Promise<void> {
  if (typeof window === 'undefined' || !('caches' in window)) return
  try {
    const cache = await caches.open(CACHE_NAME)
    await cache.put(
      CACHE_URL,
      new Response(JSON.stringify(workspace), { headers: { 'Content-Type': 'application/json' } }),
    )
  } catch {
    // Ignore private-mode cache failures. localStorage still holds the drafts.
  }
}

function parseDocuments(value: unknown): SavedDocument[] {
  if (!Array.isArray(value)) return []
  const documents: SavedDocument[] = []
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') continue
    const doc = parseDocument(item.doc)
    if (!doc) continue
    documents.push({ id: item.id, name: item.name, doc })
  }
  return documents
}

function parseTemplates(value: unknown): BlockTemplate[] {
  if (!Array.isArray(value)) return []
  const templates: BlockTemplate[] = []
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') continue
    if (isSection(item.block)) {
      templates.push({ id: item.id, name: item.name, block: item.block as SectionBlock })
      continue
    }
    if (isChild(item.block)) templates.push({ id: item.id, name: item.name, block: item.block as SectionChild })
  }
  return templates
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isHeader(value: unknown): boolean {
  return (
    isRecord(value) &&
    value.type === 'header' &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.contact === 'string' &&
    typeof value.links === 'string'
  )
}

function isSection(value: unknown): boolean {
  return (
    isRecord(value) &&
    value.type === 'section' &&
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    Array.isArray(value.children) &&
    value.children.every(isChild)
  )
}

function isChild(value: unknown): boolean {
  if (!isRecord(value) || typeof value.id !== 'string') return false
  if (value.type === 'paragraph') return typeof value.text === 'string'
  if (value.type === 'line') return typeof value.lead === 'string' && typeof value.rest === 'string'
  if (value.type === 'entry') {
    return (
      typeof value.lead === 'string' &&
      typeof value.rest === 'string' &&
      Array.isArray(value.bullets) &&
      value.bullets.every(
        (bullet) => isRecord(bullet) && typeof bullet.id === 'string' && typeof bullet.text === 'string',
      )
    )
  }
  return false
}
