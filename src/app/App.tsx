import { useCallback, useEffect, useReducer, useState, type CSSProperties } from 'react'
import { DraftTabs } from '../components/editor/DraftTabs'
import { Home } from '../components/home/Home'
import { LibraryPanel } from '../components/library/LibraryPanel'
import { Page } from '../components/editor/Page'
import { EmailPreview } from '../components/preview/EmailPreview'
import { DocumentFit, FitFlag, ResumePreview } from '../components/preview/ResumePreview'
import { Ribbon, type RibbonTab } from '../components/editor/Ribbon'
import { KeepDrafts } from '../components/storage/KeepDrafts'
import { addSection, createBlankDocument, createDraftDocument, findBlock, insertSavedBlock, withPromptBlocks } from '../model/document'
import { emailDraftFile, type EmailTarget } from '../model/emailDraft'
import { applyWriting } from '../model/writing'
import { commitHistory, createHistory, redoHistory, undoHistory, type HistoryState } from '../model/history'
import { fontFace, type FontChoice } from '../model/font'
import { blockPlainText, defaultTemplateName, isUnsaved, uniqueName } from '../model/library'
import type { Document, Spacing } from '../model/types'
import {
  chooseWorkspace,
  loadCachedWorkspace,
  loadFont,
  loadPreview,
  loadSpacing,
  loadWorkspace,
  saveFont,
  savePreview,
  saveSpacing,
  saveWorkspace,
  type BlockTemplate,
  type DraftTab,
  type SavedDocument,
  type Workspace,
} from '../storage/workspace'

type HistoryAction =
  | { type: 'commit'; doc: Document; now: number }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'replace'; doc: Document }

function writeTab(tabs: readonly DraftTab[], id: string, doc: Document): DraftTab[] {
  const index = tabs.findIndex((item) => item.id === id)
  if (index < 0 || tabs[index].doc === doc) return tabs as DraftTab[]
  const next = tabs.slice()
  next[index] = { ...tabs[index], doc }
  return next
}

function historyReducer(state: HistoryState, action: HistoryAction): HistoryState {
  if (action.type === 'undo') return undoHistory(state)
  if (action.type === 'redo') return redoHistory(state)
  if (action.type === 'replace') return createHistory({ doc: action.doc })
  return commitHistory(state, { doc: action.doc }, action.now)
}

function shapeWorkspace(workspace: Workspace): Workspace {
  const tabs = workspace.tabs.map((tab) => {
    const next = withPromptBlocks(tab.doc)
    return next === tab.doc ? tab : { ...tab, doc: next }
  })
  if (tabs.every((tab, index) => tab === workspace.tabs[index])) return workspace
  return { ...workspace, tabs }
}

export default function App() {
  const [session] = useState(() => shapeWorkspace(loadWorkspace()))
  const [history, dispatch] = useReducer(historyReducer, session, (loaded) =>
    createHistory({ doc: currentTab(loaded).doc }),
  )
  const { doc } = history.present
  const [tabs, setTabs] = useState<DraftTab[]>(session.tabs)
  const [currentId, setCurrentId] = useState(session.currentId)
  const [saved, setSaved] = useState<SavedDocument[]>(session.saved)
  const [templates, setTemplates] = useState<BlockTemplate[]>(session.templates)
  const [spacing, setSpacing] = useState<Spacing>(() => loadSpacing())
  const [showPreview, setShowPreview] = useState(() => loadPreview())
  const [font, setFont] = useState<FontChoice>(() => loadFont())
  const [ribbonTab, setRibbonTab] = useState<RibbonTab>('home')
  const [libraryOpen, setLibraryOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmCloseId, setConfirmCloseId] = useState<string | null>(null)
  const [storageReady, setStorageReady] = useState(false)
  const [view, setView] = useState<'home' | 'editor'>('home')

  const active = tabs.find((tab) => tab.id === currentId) ?? tabs[0]
  const unsaved = active ? isUnsaved(active.baseline, doc) : false

  const remember = useCallback((nextDoc: Document) => {
    setTabs((current) => writeTab(current, currentId, nextDoc))
  }, [currentId])

  const commit = useCallback(
    (next: Document) => {
      dispatch({ type: 'commit', doc: next, now: Date.now() })
      remember(next)
    },
    [remember],
  )

  const undo = useCallback(() => {
    const next = undoHistory(history)
    if (next === history) return
    dispatch({ type: 'undo' })
    remember(next.present.doc)
  }, [history, remember])

  const redo = useCallback(() => {
    const next = redoHistory(history)
    if (next === history) return
    dispatch({ type: 'redo' })
    remember(next.present.doc)
  }, [history, remember])

  const saveDraft = useCallback(() => {
    const snapshot = structuredClone(doc)
    const name = (tabs.find((tab) => tab.id === currentId)?.name || 'Untitled').trim() || 'Untitled'
    setTabs((current) => current.map((tab) => (tab.id === currentId ? { ...tab, name, baseline: snapshot } : tab)))
    setSaved((current) => {
      const entry: SavedDocument = { id: currentId, name, doc: snapshot }
      const index = current.findIndex((item) => item.id === currentId)
      if (index < 0) return [...current, entry]
      const next = current.slice()
      next[index] = entry
      return next
    })
  }, [currentId, doc, tabs])

  useEffect(() => {
    let cancel = false
    loadCachedWorkspace().then((cached) => {
      if (cancel) return
      const best = shapeWorkspace(chooseWorkspace(session, cached))
      if (best !== session) {
        setTabs(best.tabs)
        setSaved(best.saved)
        setTemplates(best.templates)
        setCurrentId(best.currentId)
        dispatch({ type: 'replace', doc: currentTab(best).doc })
      }
      setStorageReady(true)
    })
    return () => {
      cancel = true
    }
  }, [session])

  useEffect(() => {
    if (!storageReady) return
    saveWorkspace({ tabs, currentId, saved, templates })
  }, [storageReady, tabs, currentId, saved, templates])

  useEffect(() => {
    saveSpacing(spacing)
  }, [spacing])

  useEffect(() => {
    savePreview(showPreview)
  }, [showPreview])

  useEffect(() => {
    saveFont(font)
  }, [font])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 's') {
        event.preventDefault()
        saveDraft()
        return
      }
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      } else if (key === 'y') {
        event.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo, redo, saveDraft])

  function selectTab(id: string) {
    const tab = tabs.find((item) => item.id === id)
    if (!tab || tab.id === currentId) return
    setCurrentId(tab.id)
    dispatch({ type: 'replace', doc: tab.doc })
    setConfirmReset(false)
    setConfirmCloseId(null)
  }

  function startDraft(kind: string, name: string, sections: readonly { title: string; child: 'paragraph' | 'line' | 'entry' }[]) {
    const createdDoc = createDraftDocument(sections)
    const created: DraftTab = {
      id: crypto.randomUUID(),
      name: uniqueName(name, tabs.map((tab) => tab.name)),
      doc: createdDoc,
      baseline: null,
      kind,
    }
    setTabs((current) => [...current, created])
    setCurrentId(created.id)
    dispatch({ type: 'replace', doc: createdDoc })
    setView('editor')
    setConfirmReset(false)
    setConfirmCloseId(null)
  }

  function downloadEmail(target: EmailTarget) {
    const file = emailDraftFile(doc, active?.name || 'Email mass', target)
    const url = URL.createObjectURL(new Blob([file.contents], { type: 'message/rfc822;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = file.filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
  }

  function openEditor(id: string) {
    const tab = tabs.find((item) => item.id === id)
    if (!tab) return
    if (tab.id !== currentId) {
      setCurrentId(tab.id)
      dispatch({ type: 'replace', doc: tab.doc })
    }
    setView('editor')
    setConfirmReset(false)
    setConfirmCloseId(null)
  }

  function requestClose(id: string) {
    const tab = tabs.find((item) => item.id === id)
    if (!tab) return
    const working = id === currentId ? doc : tab.doc
    if (isUnsaved(tab.baseline, working)) {
      setConfirmCloseId(id)
      return
    }
    closeTab(id)
  }

  function closeTab(id: string) {
    const remaining = tabs.filter((tab) => tab.id !== id)
    setConfirmCloseId(null)
    if (remaining.length === 0) {
      setTabs([])
      setCurrentId('')
      setView('home')
      return
    }
    setTabs(remaining)
    if (id === currentId) {
      setCurrentId(remaining[0].id)
      dispatch({ type: 'replace', doc: remaining[0].doc })
    }
  }

  function renameTab(id: string, name: string) {
    setTabs((current) => current.map((tab) => (tab.id === id ? { ...tab, name } : tab)))
    setSaved((current) => current.map((item) => (item.id === id ? { ...item, name } : item)))
  }

  function openSaved(id: string) {
    const open = tabs.find((tab) => tab.id === id)
    if (open) {
      selectTab(id)
      return
    }
    const stored = saved.find((item) => item.id === id)
    if (!stored) return
    const copy = withPromptBlocks(structuredClone(stored.doc))
    const tab: DraftTab = { id: stored.id, name: stored.name, doc: copy, baseline: structuredClone(stored.doc) }
    setTabs((current) => [...current, tab])
    setCurrentId(tab.id)
    dispatch({ type: 'replace', doc: copy })
    setConfirmCloseId(null)
  }

  function deleteContinue(id: string) {
    const remaining = tabs.filter((tab) => tab.id !== id)
    setSaved((current) => current.filter((item) => item.id !== id))
    setTabs(remaining)
    setConfirmCloseId(null)
    if (remaining.length === 0) {
      setCurrentId('')
      return
    }
    if (id === currentId) {
      setCurrentId(remaining[0].id)
      dispatch({ type: 'replace', doc: remaining[0].doc })
    }
  }

  function deleteSaved(id: string) {
    setSaved((current) => current.filter((item) => item.id !== id))
    setTabs((current) => current.map((tab) => (tab.id === id ? { ...tab, baseline: null } : tab)))
  }

  function saveTemplate(blockId: string) {
    const block = findBlock(doc, blockId)
    if (!block) return
    const template: BlockTemplate = {
      id: crypto.randomUUID(),
      name: defaultTemplateName(block),
      block: structuredClone(block),
    }
    const text = blockPlainText(block)
    if (text) void navigator.clipboard?.writeText(text).catch(() => undefined)
    setTemplates((current) => [template, ...current])
    setLibraryOpen(true)
  }

  function reset() {
    commit(createBlankDocument())
    setConfirmReset(false)
  }

  if (!storageReady) {
    return <div className="app" aria-busy="true" aria-label="Opening drafts" />
  }

  if (view === 'home') {
    return (
      <div className="app">
        <KeepDrafts />
        <Home
          tabs={tabs}
          saved={saved}
          onOpenTab={openEditor}
          onOpenSaved={(id) => {
            openSaved(id)
            setView('editor')
          }}
          onDelete={deleteContinue}
          onStart={startDraft}
        />
      </div>
    )
  }

  const face = fontFace(font.family)
  const documentStyle = {
    '--doc-font': face.stack,
    '--doc-size': `${font.size}pt`,
  } as CSSProperties

  return (
    <div className="app" style={documentStyle}>
      <KeepDrafts />
      <DocumentFit
        doc={doc}
        spacing={spacing}
        size={font.size}
        fontStamp={`${font.family}-${font.size}`}
        onUseSize={(size) => setFont((current) => ({ ...current, size }))}
      >
        {(fit) => (
          <>
      <div className="chrome">
        <Ribbon
          tab={ribbonTab}
          documentName={active?.name ?? 'Untitled'}
          font={font}
          spacing={spacing}
          libraryOpen={libraryOpen}
          showPreview={showPreview}
          saveDisabled={!unsaved}
          undoDisabled={history.past.length === 0}
          redoDisabled={history.future.length === 0}
          confirmReset={confirmReset}
          onTab={setRibbonTab}
          onHome={() => setView('home')}
          onSave={saveDraft}
          onUndo={undo}
          onRedo={redo}
          onFontFamily={(family) => setFont((current) => ({ ...current, family: fontFace(family).id }))}
          onFontSize={(size) => setFont((current) => ({ ...current, size }))}
          onSpacing={setSpacing}
          onToggleLibrary={() => setLibraryOpen((current) => !current)}
          onTogglePreview={() => setShowPreview((current) => !current)}
          onAddSection={() => commit(addSection(doc))}
          onAskReset={() => setConfirmReset(true)}
          onConfirmReset={reset}
          onCancelReset={() => setConfirmReset(false)}
          onPrint={() => window.print()}
          emailDraft={active?.kind === 'email-mass'}
          onDownloadEmail={downloadEmail}
        />
        <DraftTabs
          tabs={tabs}
          currentId={currentId}
          currentDoc={doc}
          confirmCloseId={confirmCloseId}
          onSelect={selectTab}
          onNew={() => setView('home')}
          onRequestClose={requestClose}
          onConfirmClose={closeTab}
          onCancelClose={() => setConfirmCloseId(null)}
        />
      </div>
      <div className="workspace" data-preview={showPreview ? 'on' : 'off'} data-library={libraryOpen ? 'on' : 'off'}>
        <main className="stack-column">
          {showPreview || active?.kind === 'email-mass' ? null : <FitFlag fit={fit} />}
          <Page doc={doc} onChange={commit} onSaveTemplate={saveTemplate} />
        </main>
        {active?.kind === 'email-mass' ? (
          <EmailPreview doc={doc} hidden={!showPreview} onHide={() => setShowPreview(false)} onApplyNote={(note) => commit(applyWriting(doc, note))} />
        ) : (
          <ResumePreview
            doc={doc}
            spacing={spacing}
            hidden={!showPreview}
            fit={fit}
            onHide={() => setShowPreview(false)}
            onApplyNote={(note) => commit(applyWriting(doc, note))}
          />
        )}
        {libraryOpen ? (
          <LibraryPanel
            tabs={tabs}
            saved={saved}
            currentId={currentId}
            currentDoc={doc}
            templates={templates}
            onRenameTab={renameTab}
            onSelectTab={selectTab}
            onNewDraft={() => setView('home')}
            onOpenSaved={openSaved}
            onDeleteSaved={deleteSaved}
            onRenameTemplate={(id, name) =>
              setTemplates((current) => current.map((item) => (item.id === id ? { ...item, name } : item)))
            }
            onInsertTemplate={(template) => commit(insertSavedBlock(doc, template.block))}
            onUpdateTemplate={(id, block) =>
              setTemplates((current) => current.map((item) => (item.id === id ? { ...item, block } : item)))
            }
            onDeleteTemplate={(id) => setTemplates((current) => current.filter((item) => item.id !== id))}
          />
        ) : null}
      </div>
          </>
        )}
      </DocumentFit>
    </div>
  )
}

function currentTab(workspace: Workspace): DraftTab {
  return (
    workspace.tabs.find((tab) => tab.id === workspace.currentId) ??
    workspace.tabs[0] ?? {
      id: 'empty',
      name: 'Untitled',
      doc: createBlankDocument(),
      baseline: null,
    }
  )
}
