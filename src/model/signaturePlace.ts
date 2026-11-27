import type { SignatureMark } from './types'

export const SIGNATURE_SLIDER = {
  x: { min: -48, max: 240 },
  y: { min: -32, max: 96 },
} as const

const SUGGESTED = {
  signature: { x: 18, y: 10 },
  photo: { x: 0, y: 12 },
} as const

export function suggestedSignaturePlace(kind: SignatureMark['kind']): { x: number; y: number } {
  return { ...SUGGESTED[kind] }
}

export function signaturePlace(mark: Pick<SignatureMark, 'kind' | 'x' | 'y'>): { x: number; y: number } {
  const suggested = SUGGESTED[mark.kind]
  return {
    x: clamp(mark.x ?? suggested.x, SIGNATURE_SLIDER.x.min, SIGNATURE_SLIDER.x.max),
    y: clamp(mark.y ?? suggested.y, SIGNATURE_SLIDER.y.min, SIGNATURE_SLIDER.y.max),
  }
}

export function signatureAtSuggested(mark: Pick<SignatureMark, 'kind' | 'x' | 'y'>): boolean {
  const place = signaturePlace(mark)
  const suggested = SUGGESTED[mark.kind]
  return place.x === suggested.x && place.y === suggested.y
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min
  return Math.min(max, Math.max(min, Math.round(value)))
}
