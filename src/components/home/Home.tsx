import { useEffect, useState } from 'react'
import { DRAFT_KINDS, SHARED_TIPS, draftKindById, type Recommendation } from '../../template/drafts'
import type { DraftTab, SavedDocument } from '../../storage/workspace'
import { BrandButton } from '../brand/BrandButton'

type Props = {
  tabs: readonly DraftTab[]
  saved: readonly SavedDocument[]
  onOpenTab: (id: string) => void
  onOpenSaved: (id: string) => void
  onDelete: (id: string) => void
  onStart: (kindId: string, name: string, sections: readonly { title: string; child: Recommendation['child'] }[]) => void
}

export function Home({ tabs, saved, onOpenTab, onOpenSaved, onDelete, onStart }: Props) {
  const [kindId, setKindId] = useState(DRAFT_KINDS[0].id)
  const [selected, setSelected] = useState<string[]>(() => DRAFT_KINDS[0].recommendations.map((item) => item.id))
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const kind = draftKindById(kindId)
  const closedSaved = saved.filter((item) => !tabs.some((tab) => tab.id === item.id))

  function chooseKind(id: string) {
    const next = draftKindById(id)
    setKindId(next.id)
    setSelected(next.recommendations.map((item) => item.id))
  }

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  useEffect(() => {
    if (!pendingDeleteId) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setPendingDeleteId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pendingDeleteId])

  function start() {
    const sections = kind.recommendations
      .filter((item) => selected.includes(item.id))
      .map((item) => ({ title: `${item.title}:`, child: item.child }))
    onStart(kind.id, kind.name, sections)
  }

  return (
    <div className="home">
      <header className="home-intro">
        <div className="home-menu">
          <BrandButton className="home-kicker" />
          <a
            className="home-about"
            href="https://tw-song.github.io/biography/#home"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="about-me"
          >
            <img src={`${import.meta.env.BASE_URL}biography-icon.svg`} alt="" width="16" height="16" />
            About Me
          </a>
        </div>
        <h1>What do you want to draft?</h1>
        <p>Choose a starting point, then keep the blocks that fit. Nothing is filled in for you.</p>
      </header>
      {tabs.length > 0 || closedSaved.length > 0 ? (
        <section className="home-continue" aria-label="Continue">
          <h2>Continue</h2>
          <div className="home-continue-list">
            {tabs.map((tab) => (
              <ContinueCard
                key={tab.id}
                id={tab.id}
                name={tab.name || 'Untitled'}
                detail="Open draft"
                testId={`continue-${tab.id}`}
                onOpen={() => onOpenTab(tab.id)}
                onAskDelete={() => setPendingDeleteId(tab.id)}
              />
            ))}
            {closedSaved.map((item) => (
              <ContinueCard
                key={item.id}
                id={item.id}
                name={item.name || 'Untitled'}
                detail="Saved"
                testId={`continue-saved-${item.id}`}
                onOpen={() => onOpenSaved(item.id)}
                onAskDelete={() => setPendingDeleteId(item.id)}
              />
            ))}
          </div>
        </section>
      ) : null}
      {pendingDeleteId ? (
        <div
          className="modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPendingDeleteId(null)
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-draft-title">
            <p id="delete-draft-title">Are you sure you want to delete this?</p>
            <div className="modal-actions">
              <button
                type="button"
                data-testid="delete-draft-yes"
                onClick={() => {
                  onDelete(pendingDeleteId)
                  setPendingDeleteId(null)
                }}
              >
                Yes
              </button>
              <button type="button" data-testid="delete-draft-no" onClick={() => setPendingDeleteId(null)}>
                No
              </button>
            </div>
          </div>
        </div>
      ) : null}
      <div className="home-kinds" role="listbox" aria-label="Draft types">
        {DRAFT_KINDS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={item.id === kind.id}
            data-testid={`kind-${item.id}`}
            className="home-kind"
            onClick={() => chooseKind(item.id)}
          >
            <strong>{item.name}</strong>
            <span>{item.summary}</span>
          </button>
        ))}
      </div>
      <section className="home-detail" aria-label={`${kind.name} recommendations`}>
        <div className="home-detail-head">
          <h2>{kind.name}</h2>
          <p>{kind.summary}</p>
        </div>
        {kind.recommendations.length > 0 ? (
          <ul className="home-recs">
            {kind.recommendations.map((item) => {
              const checked = selected.includes(item.id)
              return (
                <li key={item.id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      data-testid={`recommend-${item.id}`}
                      onChange={() => toggle(item.id)}
                    />
                    <span>
                      <strong>{item.title}</strong>
                      <span className="home-block">{blockLabel(item.child)}</span>
                      <span className="home-detail-copy">{item.detail}</span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="home-empty">Start with only the title, contact, and links. Add a section when you need one.</p>
        )}
        <button type="button" className="home-start" data-testid="start-draft" onClick={start}>
          Start {kind.name.toLowerCase()}
        </button>
      </section>
      <section className="home-tips" aria-label="What you can use">
        <h2>What you can use</h2>
        <ul>
          {SHARED_TIPS.map((tip) => (
            <li key={tip.title}>
              <strong>{tip.title}</strong>
              <span>{tip.detail}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function ContinueCard({
  id,
  name,
  detail,
  testId,
  onOpen,
  onAskDelete,
}: {
  id: string
  name: string
  detail: string
  testId: string
  onOpen: () => void
  onAskDelete: () => void
}) {
  return (
    <div className="home-continue-card">
      <button type="button" className="home-continue-open" data-testid={testId} onClick={onOpen}>
        {name}
        <span>{detail}</span>
      </button>
      <button
        type="button"
        className="home-continue-close"
        aria-label={`Delete ${name}`}
        data-testid={`delete-continue-${id}`}
        onClick={onAskDelete}
      >
        ×
      </button>
    </div>
  )
}

function blockLabel(child: Recommendation['child']): string {
  if (child === 'paragraph') return 'Paragraph'
  if (child === 'line') return 'Line'
  return 'Entry'
}
