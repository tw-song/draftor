import { describe, expect, it } from 'vitest'
import { pageDoesNotFit } from './fit'
import { smallerFontSize } from './font'

describe('page fit', () => {
  it('flags a one-page draft whose body is taller than the page', () => {
    expect(pageDoesNotFit({ spacing: 'compact', header: 96, footer: 67, body: 1200 })).toBe(true)
  })

  it('leaves a short one-page draft alone', () => {
    expect(pageDoesNotFit({ spacing: 'compact', header: 96, footer: 67, body: 400 })).toBe(false)
  })

  it('lets a long draft continue when more pages are allowed', () => {
    expect(pageDoesNotFit({ spacing: 'template', header: 96, footer: 67, body: 2400 })).toBe(false)
  })

  it('flags a header and footer that leave no room for the body', () => {
    expect(pageDoesNotFit({ spacing: 'template', header: 700, footer: 500, body: 200 })).toBe(true)
  })
})

describe('smaller font size', () => {
  it('steps from 12 to 11 and from 11 to 10', () => {
    expect(smallerFontSize(12)).toBe(11)
    expect(smallerFontSize(11)).toBe(10)
    expect(smallerFontSize(10)).toBeNull()
  })
})