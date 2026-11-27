import { describe, expect, it } from 'vitest'
import { EMOJI_GROUPS, searchEmojis } from './emojis'

describe('emoji search', () => {
  it('returns every emoji when the search is empty', () => {
    const total = EMOJI_GROUPS.reduce((count, group) => count + group.emojis.length, 0)
    expect(searchEmojis('')).toHaveLength(total)
    expect(searchEmojis('   ')).toHaveLength(total)
  })

  it('finds emojis by name or keyword', () => {
    expect(searchEmojis('heart').map((emoji) => emoji.char)).toContain('❤️')
    expect(searchEmojis('thanks').map((emoji) => emoji.char)).toContain('🙏')
    expect(searchEmojis('email').map((emoji) => emoji.char)).toEqual(['📧'])
    expect(searchEmojis('zzzz')).toEqual([])
  })
})
