import { useEffect, useState } from 'react'
import { keepDraftsOnThisComputer, storagePersistence } from '../../storage/workspace'

const ASKED_KEY = 'draftor.keepAsked'

export function KeepDrafts() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (readAsked()) return
    storagePersistence().then((state) => {
      if (state === 'needed') setOpen(true)
    })
  }, [])

  if (!open) return null

  function dismiss(answer: 'yes' | 'no') {
    try {
      localStorage.setItem(ASKED_KEY, answer)
    } catch {
      // The choice still applies for this visit.
    }
    setOpen(false)
  }

  return (
    <div className="keep-drafts" role="region" aria-label="Keep drafts on this computer">
      <p>Keep your drafts on this computer so they are here when you come back.</p>
      <button
        type="button"
        data-testid="keep-drafts"
        onClick={() => {
          void keepDraftsOnThisComputer().finally(() => dismiss('yes'))
        }}
      >
        Keep drafts
      </button>
      <button type="button" className="ghost" data-testid="keep-drafts-later" onClick={() => dismiss('no')}>
        Not now
      </button>
    </div>
  )
}

function readAsked(): boolean {
  try {
    return localStorage.getItem(ASKED_KEY) != null
  } catch {
    return false
  }
}
