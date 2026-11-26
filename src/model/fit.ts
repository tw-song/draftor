import type { Spacing } from './types'

const PAGE_PX = 11 * 96
const MIN_BODY = 96

export function pageDoesNotFit(input: {
  spacing: Spacing
  header: number
  footer: number
  body: number
}): boolean {
  const viewport = Math.max(MIN_BODY, PAGE_PX - input.header - input.footer)
  const crushed = input.header + input.footer + MIN_BODY > PAGE_PX + 1
  const onePage = input.spacing === 'compact' && input.body > viewport + 1
  return crushed || onePage
}
