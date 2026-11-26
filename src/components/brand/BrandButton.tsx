import { useEffect, useId, useRef, useState } from 'react'

const CREATED_ON = 'October 30, 2026'
const PUBLISHED_ON = 'November 26, 2026'
const UPDATED_ON = 'November 26, 2026'

export function BrandButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const bubbleId = useId()

  useEffect(() => {
    if (!open) return
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="brand" ref={root}>
      <button
        type="button"
        className={['brand-button', className].filter(Boolean).join(' ')}
        aria-expanded={open}
        aria-controls={bubbleId}
        data-testid="brand-button"
        onClick={() => setOpen((value) => !value)}
      >
        <img className="brand-mark" src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="16" height="16" />
        Draftor
      </button>
      {open ? (
        <div className="brand-bubble" id={bubbleId} role="dialog" aria-label="Draftor" data-testid="brand-bubble">
          <p>Created on {CREATED_ON}.</p>
          <p>Published on {PUBLISHED_ON}.</p>
          <p>Updated on {UPDATED_ON}.</p>
        </div>
      ) : null}
    </div>
  )
}
