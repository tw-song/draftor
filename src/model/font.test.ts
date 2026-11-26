import { describe, expect, it } from 'vitest'
import { DEFAULT_FONT, parseFontChoice } from './font'

describe('parseFontChoice', () => {
  it('keeps a known family and size', () => {
    expect(parseFontChoice({ family: 'georgia', size: 12 })).toEqual({ family: 'georgia', size: 12 })
  })

  it('falls back when the stored choice is not a document font', () => {
    expect(parseFontChoice({ family: 'comic sans', size: 13 })).toEqual(DEFAULT_FONT)
    expect(parseFontChoice({ family: 'georgia', size: 16 })).toEqual({ family: 'georgia', size: 11 })
    expect(parseFontChoice(null)).toEqual(DEFAULT_FONT)
  })
})
