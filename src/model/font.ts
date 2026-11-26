export const FONTS = [
  { id: 'calibri', label: 'Calibri', stack: 'Calibri, Carlito, Candara, "Segoe UI", sans-serif' },
  { id: 'cambria', label: 'Cambria', stack: 'Cambria, Georgia, serif' },
  { id: 'georgia', label: 'Georgia', stack: 'Georgia, serif' },
  { id: 'garamond', label: 'Garamond', stack: 'Garamond, "Palatino Linotype", Palatino, serif' },
  { id: 'times', label: 'Times New Roman', stack: '"Times New Roman", Times, serif' },
  { id: 'palatino', label: 'Palatino', stack: 'Palatino, "Palatino Linotype", "Book Antiqua", serif' },
  { id: 'arial', label: 'Arial', stack: 'Arial, Helvetica, sans-serif' },
  { id: 'helvetica', label: 'Helvetica', stack: 'Helvetica, Arial, sans-serif' },
] as const

export const FONT_SIZES = [10, 11, 12] as const

export type FontId = (typeof FONTS)[number]['id']
export type FontFace = (typeof FONTS)[number]
export type FontChoice = { family: FontId; size: number }

export const DEFAULT_FONT: FontChoice = { family: 'calibri', size: 11 }

export function smallerFontSize(size: number): number | null {
  const smaller = FONT_SIZES.filter((item) => item < size)
  return smaller.length > 0 ? smaller[smaller.length - 1] : null
}

export function fontFace(id: string): FontFace {
  return FONTS.find((item) => item.id === id) ?? FONTS[0]
}

export function parseFontChoice(value: unknown): FontChoice {
  if (!isRecord(value)) return DEFAULT_FONT
  const family = fontFace(typeof value.family === 'string' ? value.family : '').id
  const size = FONT_SIZES.find((item) => item === value.size) ?? DEFAULT_FONT.size
  const knownFamily = typeof value.family === 'string' && FONTS.some((item) => item.id === value.family)
  return {
    family: knownFamily ? family : DEFAULT_FONT.family,
    size,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
