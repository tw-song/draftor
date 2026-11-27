import { describe, expect, it } from 'vitest'
import { joinPipe, replacePipe, splitPipe } from './pipe'

describe('contact bubbles', () => {
  it('puts the text after enter in a bubble below and after tab in a bubble to the right', () => {
    expect(splitPipe('Seattle, WA', 0, 9, 'below')).toEqual({ value: 'Seattle, \nWA', focusIndex: 1, caret: 0 })
    expect(splitPipe('Seattle', 0, 7, 'below')).toEqual({ value: 'Seattle\n', focusIndex: 1, caret: 0 })
    expect(splitPipe('Seattle, WA', 0, 9, 'right')).toEqual({ value: 'Seattle,  | WA', focusIndex: 1, caret: 0 })
    expect(splitPipe('Seattle | WA', 1, 0, 'below')).toEqual({ value: 'Seattle | \n | WA', focusIndex: 3, caret: 0 })
  })

  it('joins a bubble back into the one on its left', () => {
    expect(joinPipe('Seattle | WA', 1)).toEqual({ value: 'SeattleWA', focusIndex: 0, caret: 7 })
    expect(joinPipe('Seattle', 0)).toBeNull()
    expect(joinPipe('Seattle\nWA', 1)).toBeNull()
    expect(joinPipe('Seattle\n', 1)).toEqual({ value: 'Seattle', focusIndex: 0, caret: 7 })
  })

  it('turns a pasted line break into a bubble below', () => {
    expect(replacePipe('Seattle', 0, 'Seattle\nWA')).toEqual({ value: 'Seattle\nWA', focusIndex: 1, caret: 2 })
  })
})
