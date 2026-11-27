import { createBlankDocument } from '../model/document'
import { parseFontChoice, type FontChoice } from '../model/font'
import type { Document, HeaderBlock, SectionBlock, SectionChild, Spacing } from '../model/types'

const DOC_KEY = 'draftor.document.v2'
const DOCS_KEY = 'draftor.documents.v1'
const TABS_KEY = 'draftor.tabs.v1'
const SAVED_KEY = 'draftor.saved.v1'
const CURRENT_KEY = 'draftor.currentDocument.v1'
const TEMPLATES_KEY = 'draftor.blockTemplates.v1'
const SPACING_KEY = 'draftor.spacing.v1'
const PREVIEW_KEY = 'draftor.preview.v2'
const FONT_KEY = 'draftor.font.v1'
const SAVED_AT_KEY = 'draftor.savedAt.v1'
const LEGACY_KEYS = ['draftor.document.v1', 'draftor.dismissed.v1', 'draftor.applied.v1']
const CACHE_NAME = 'draftor-drafts'
const CACHE_URL = 'https://draftor.local/workspace'
const COOKIE_PREFIX = 'draftor_ws_'
const LEGACY_COOKIE = 'draftor_workspace'
const COOKIE_CHUNK = 3200
const COOKIE_LIMIT = 20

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
  kind?: string
}

export type BlockTemplate = {
  id: string
  name: string
  block: HeaderBlock | SectionBlock | SectionChild
}

export type Workspace = {
  tabs: DraftTab[]
  currentId: string
  saved: SavedDocument[]
  templates: BlockTemplate[]
  savedAt?: number
}

function clearLegacyDraft(): void {
  try {
    for (const key of LEGACY_KEYS) localStorage.removeItem(key)
  } catch {
    // Ignore private-mode storage failures.
  }
}

export function hasLocalDraft(): boolean {
  return workspaceWeight(loadWorkspace()) > 0
}

export function workspaceWeight(workspace: Workspace): number {
  return workspace.tabs.length + workspace.saved.length + workspace.templates.length
}

export function chooseWorkspace(primary: Workspace, extra: Workspace | null): Workspace {
  if (!extra || extra === primary) return primary
  const primaryAt = primary.savedAt ?? 0
  const extraAt = extra.savedAt ?? 0
  const primaryWeight = workspaceWeight(primary)
  const extraWeight = workspaceWeight(extra)
  if (primaryAt > 0 && extraAt > 0) return primaryAt >= extraAt ? primary : extra
  if (primaryAt > 0) return primaryWeight === 0 && extraWeight > 0 ? extra : primary
  if (extraAt > 0) return extraWeight === 0 && primaryWeight > 0 ? primary : extra
  return extraWeight > primaryWeight ? extra : primary
}

export function loadWorkspace(): Workspace {
  clearLegacyDraft()
  return chooseWorkspace(readStoredWorkspace(), readCookieWorkspace())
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
  const stamped = { ...workspace, savedAt: Date.now() }
  writeJson(TABS_KEY, stamped.tabs)
  writeJson(SAVED_KEY, stamped.saved)
  writeJson(CURRENT_KEY, stamped.currentId)
  writeJson(TEMPLATES_KEY, stamped.templates)
  writeJson(SAVED_AT_KEY, stamped.savedAt)
  const current = stamped.tabs.find((item) => item.id === stamped.currentId)
  if (current) writeJson(DOC_KEY, current.doc)
  else {
    try {
      localStorage.removeItem(DOC_KEY)
    } catch {
      // Ignore private-mode storage failures.
    }
  }
  const cookieFits = writeCookieBackup(stamped)
  void writeCache(stamped).then((cached) => {
    if (cached && !cookieFits) clearCookieBackup()
  })
}

export async function storagePersistence(): Promise<'granted' | 'needed' | 'unsupported'> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist || !navigator.storage.persisted) return 'unsupported'
  try {
    if (await navigator.storage.persisted()) return 'granted'
    return 'needed'
  } catch {
    return 'unsupported'
  }
}

export async function keepDraftsOnThisComputer(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
  try {
    return await navigator.storage.persist()
  } catch {
    return false
  }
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

function readStoredWorkspace(): Workspace {
  const templates = parseTemplates(readJson(TEMPLATES_KEY))
  const rawTabs = readJson(TABS_KEY)
  const currentRaw = readJson(CURRENT_KEY)
  const stamp = readJson(SAVED_AT_KEY)
  const savedAt = typeof stamp === 'number' ? stamp : undefined
  if (Array.isArray(rawTabs)) {
    const storedTabs = parseTabs(rawTabs)
    const savedDocs = parseDocuments(readJson(SAVED_KEY))
    if (storedTabs.length === 0) return { tabs: [], currentId: '', saved: savedDocs, templates, savedAt }
    return { ...finishWorkspace(storedTabs, savedDocs, currentRaw, templates), savedAt }
  }
  const legacyDocs = parseDocuments(readJson(DOCS_KEY))
  if (legacyDocs.length > 0) {
    return {
      ...finishWorkspace(
        legacyDocs.map((item) => ({ ...item, baseline: structuredClone(item.doc) })),
        legacyDocs,
        currentRaw,
        templates,
      ),
      savedAt,
    }
  }
  const legacy = parseDocument(readJson(DOC_KEY))
  if (!legacy && templates.length === 0) return { tabs: [], currentId: '', saved: [], templates, savedAt }
  const doc = legacy ?? createBlankDocument()
  return {
    tabs: [{ id: 'doc-1', name: 'Untitled', doc, baseline: legacy ? structuredClone(doc) : null }],
    currentId: 'doc-1',
    saved: legacy ? [{ id: 'doc-1', name: 'Untitled', doc: structuredClone(doc) }] : [],
    templates,
    savedAt,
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
  if (tabs.length === 0 && parseDocuments(value.saved).length === 0 && parseTemplates(value.templates).length === 0) return null
  const saved = parseDocuments(value.saved)
  const templates = parseTemplates(value.templates)
  if (tabs.length === 0) {
    return { tabs: [], currentId: '', saved, templates, savedAt: stampOf(value) }
  }
  return { ...finishWorkspace(tabs, saved, value.currentId, templates), savedAt: stampOf(value) }
}

function stampOf(value: Record<string, unknown>): number | undefined {
  return typeof value.savedAt === 'number' ? value.savedAt : undefined
}

function parseTabs(value: unknown): DraftTab[] {
  if (!Array.isArray(value)) return []
  const tabs: DraftTab[] = []
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') continue
    const doc = parseDocument(item.doc)
    if (!doc) continue
    const baseline = item.baseline === null ? null : parseDocument(item.baseline)
    const kind = typeof item.kind === 'string' ? item.kind : undefined
    tabs.push({ id: item.id, name: item.name, doc, baseline, kind })
  }
  return tabs
}

function readCookieWorkspace(): Workspace | null {
  if (typeof document === 'undefined') return null
  const pairs = document.cookie.split('; ').filter(Boolean)
  const chunks = pairs
    .map((part) => {
      const index = part.indexOf('=')
      return { name: part.slice(0, index), value: part.slice(index + 1) }
    })
    .filter((part) => part.name.startsWith(COOKIE_PREFIX))
    .sort((a, b) => Number(a.name.slice(COOKIE_PREFIX.length)) - Number(b.name.slice(COOKIE_PREFIX.length)))
  const encoded = chunks.map((part) => part.value).join('')
  const legacy = pairs.find((part) => part.startsWith(`${LEGACY_COOKIE}=`))
  const payload = encoded || (legacy ? legacy.slice(LEGACY_COOKIE.length + 1) : '')
  if (!payload) return null
  try {
    return parseWorkspace(JSON.parse(decodeURIComponent(payload)))
  } catch {
    return null
  }
}

function writeCookieBackup(workspace: Workspace): boolean {
  if (typeof document === 'undefined') return false
  const encoded = encodeURIComponent(JSON.stringify(workspace))
  if (encoded.length > COOKIE_CHUNK * COOKIE_LIMIT) return false
  for (let index = 0; index < COOKIE_LIMIT; index += 1) expireCookie(`${COOKIE_PREFIX}${index}`)
  expireCookie(LEGACY_COOKIE)
  for (let start = 0, index = 0; start < encoded.length; start += COOKIE_CHUNK, index += 1) {
    document.cookie = `${COOKIE_PREFIX}${index}=${encoded.slice(start, start + COOKIE_CHUNK)}; path=/; max-age=31536000; samesite=lax`
  }
  return true
}

function clearCookieBackup(): void {
  if (typeof document === 'undefined') return
  for (let index = 0; index < COOKIE_LIMIT; index += 1) expireCookie(`${COOKIE_PREFIX}${index}`)
  expireCookie(LEGACY_COOKIE)
}

function expireCookie(name: string): void {
  document.cookie = `${name}=; path=/; max-age=0; samesite=lax`
}

async function writeCache(workspace: Workspace): Promise<boolean> {
  if (typeof window === 'undefined' || !('caches' in window)) return false
  try {
    const cache = await caches.open(CACHE_NAME)
    await cache.put(
      CACHE_URL,
      new Response(JSON.stringify(workspace), { headers: { 'Content-Type': 'application/json' } }),
    )
    return true
  } catch {
    return false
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
    if (isHeader(item.block)) {
      templates.push({ id: item.id, name: item.name, block: item.block as HeaderBlock })
      continue
    }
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
