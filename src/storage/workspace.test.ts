import { describe, expect, it } from 'vitest'
import { chooseWorkspace, workspaceWeight, type Workspace } from './workspace'
import { createBlankDocument } from '../model/document'

function workspace(partial: Partial<Workspace> = {}): Workspace {
  return {
    tabs: [],
    currentId: '',
    saved: [],
    templates: [],
    ...partial,
  }
}

const draft = {
  id: 'draft-1',
  name: 'Resume',
  doc: createBlankDocument(),
  baseline: null,
}

describe('saved drafts on this computer', () => {
  it('keeps the newer copy when both have a save time', () => {
    const older = workspace({ tabs: [draft], currentId: draft.id, savedAt: 10 })
    const newer = workspace({ tabs: [], savedAt: 20 })
    expect(chooseWorkspace(older, newer)).toBe(newer)
    expect(chooseWorkspace(newer, older)).toBe(newer)
  })

  it('restores a backup when this computer has an empty copy with no save time', () => {
    const empty = workspace()
    const backup = workspace({ tabs: [draft], currentId: draft.id })
    expect(chooseWorkspace(empty, backup)).toBe(backup)
    expect(workspaceWeight(backup)).toBe(1)
  })

  it('keeps drafts already on this computer when the backup is empty', () => {
    const local = workspace({ tabs: [draft], currentId: draft.id })
    const emptyBackup = workspace({ savedAt: 50 })
    expect(chooseWorkspace(local, emptyBackup)).toBe(local)
  })
})
