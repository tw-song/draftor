import { useEffect, useId, useRef, useState } from 'react'
import { EMOJI_GROUPS, searchEmojis } from '../../model/emojis'

export function EmojiPicker({ onPick }: { onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false)
  const [above, setAbove] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const searchId = useId()
  const results = searchEmojis(query)
  const browsing = query.trim() === ''

  useEffect(() => {
    if (!open) return
    const rect = rootRef.current?.getBoundingClientRect()
    setAbove(rect ? window.innerHeight - rect.bottom < 280 : false)
    searchRef.current?.focus()
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  function choose(emoji: string) {
    onPick(emoji)
    setOpen(false)
    setQuery('')
  }

  return (
    <div className="emoji-picker" ref={rootRef}>
      <button
        type="button"
        className="emoji-open"
        data-testid="emoji-open"
        aria-label="Emojis"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Add an emoji"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setOpen((current) => !current)}
      >
        <SmileyIcon />
      </button>
      {open ? (
        <div className={above ? 'emoji-panel is-above' : 'emoji-panel'} role="dialog" aria-label="Emojis">
          <input
            ref={searchRef}
            id={searchId}
            className="emoji-search"
            data-testid="emoji-search"
            aria-label="Search emojis"
            placeholder="Search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="emoji-results">
            {results.length === 0 ? <p className="emoji-empty">No emojis match.</p> : null}
            {browsing
              ? EMOJI_GROUPS.map((group) => (
                  <section key={group.id} aria-label={group.label}>
                    <h3>{group.label}</h3>
                    <div className="emoji-grid">
                      {group.emojis.map((emoji) => (
                        <EmojiChoice key={emoji.char} char={emoji.char} name={emoji.name} onChoose={choose} />
                      ))}
                    </div>
                  </section>
                ))
              : (
                  <div className="emoji-grid">
                    {results.map((emoji) => (
                      <EmojiChoice key={emoji.char} char={emoji.char} name={emoji.name} onChoose={choose} />
                    ))}
                  </div>
                )}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function EmojiChoice({ char, name, onChoose }: { char: string; name: string; onChoose: (emoji: string) => void }) {
  return (
    <button type="button" className="emoji-choice" data-testid="emoji-choice" aria-label={name} title={name} onMouseDown={(event) => event.preventDefault()} onClick={() => onChoose(char)}>
      {char}
    </button>
  )
}

function SmileyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="6" cy="6.7" r="0.8" fill="currentColor" />
      <circle cx="10" cy="6.7" r="0.8" fill="currentColor" />
      <path d="M5.2 9.3c.7 1.2 1.6 1.8 2.8 1.8s2.1-.6 2.8-1.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
