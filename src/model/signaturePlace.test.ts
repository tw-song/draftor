import { describe, expect, it } from 'vitest'
import { signatureAtSuggested, signaturePlace } from './signaturePlace'

describe('signature placement', () => {
  it('starts a signature and a photo in a suggested place', () => {
    expect(signaturePlace({ kind: 'signature' })).toEqual({ x: 18, y: 10 })
    expect(signaturePlace({ kind: 'photo' })).toEqual({ x: 0, y: 12 })
  })

  it('knows when a slider has left the suggested place', () => {
    expect(signatureAtSuggested({ kind: 'signature' })).toBe(true)
    expect(signatureAtSuggested({ kind: 'signature', x: 18, y: 10 })).toBe(true)
    expect(signatureAtSuggested({ kind: 'signature', x: 4, y: 10 })).toBe(false)
    expect(signatureAtSuggested({ kind: 'photo', x: 0, y: 12 })).toBe(true)
  })

  it('keeps a slider position inside the allowed range', () => {
    expect(signaturePlace({ kind: 'signature', x: 48, y: -10 })).toEqual({ x: 48, y: -10 })
    expect(signaturePlace({ kind: 'photo', x: 999, y: -999 })).toEqual({ x: 240, y: -32 })
  })
})