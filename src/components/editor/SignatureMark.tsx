import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { setSectionMark } from '../../model/document'
import { SIGNATURE_SLIDER, signatureAtSuggested, signaturePlace, suggestedSignaturePlace } from '../../model/signaturePlace'
import type { Document, SectionBlock, SignatureMark } from '../../model/types'

type Change = (doc: Document) => void

export function SignatureMarkEditor({
  section,
  doc,
  onChange,
}: {
  section: SectionBlock
  doc: Document
  onChange: Change
}) {
  const photoInput = useRef<HTMLInputElement>(null)
  const signatureInput = useRef<HTMLInputElement>(null)
  const [mode, setMode] = useState<'choose' | 'draw' | 'camera'>('choose')
  const [error, setError] = useState('')
  const mark = section.mark

  function save(next: SignatureMark) {
    setError('')
    setMode('choose')
    const previous = section.mark
    const place = signaturePlace(next.kind === previous?.kind ? { ...previous, ...next } : next)
    onChange(setSectionMark(doc, section.id, { ...next, x: next.x ?? place.x, y: next.y ?? place.y }))
  }

  function move(axis: 'x' | 'y', value: number) {
    if (!mark) return
    const place = signaturePlace(mark)
    onChange(setSectionMark(doc, section.id, { ...mark, ...place, [axis]: value }))
  }

  function resetPlace() {
    if (!mark) return
    onChange(setSectionMark(doc, section.id, { ...mark, ...suggestedSignaturePlace(mark.kind) }))
  }

  async function chooseFile(file: File | undefined, kind: SignatureMark['kind']) {
    if (!file) return
    try {
      save({ kind, src: await imageFileToMark(file, kind) })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not read that image.')
    }
  }

  return (
    <div className="signature-mark" data-testid={`signature-mark-${section.id}`}>
      {mark ? (
        <figure className="signature-preview">
          <div className="signature-frame">
            <img
              src={mark.src}
              alt={mark.kind === 'photo' ? 'Photo' : 'Signature'}
              style={placeStyle(signaturePlace(mark))}
            />
          </div>
          <button type="button" data-testid="signature-remove" onClick={() => onChange(setSectionMark(doc, section.id, null))}>
            Remove {mark.kind}
          </button>
          <div className="signature-sliders">
            <label>
              Across
              <input
                type="range"
                data-testid="signature-slide-x"
                min={SIGNATURE_SLIDER.x.min}
                max={SIGNATURE_SLIDER.x.max}
                value={signaturePlace(mark).x}
                onChange={(event) => move('x', Number(event.target.value))}
              />
            </label>
            <label>
              Down
              <input
                type="range"
                data-testid="signature-slide-y"
                min={SIGNATURE_SLIDER.y.min}
                max={SIGNATURE_SLIDER.y.max}
                value={signaturePlace(mark).y}
                onChange={(event) => move('y', Number(event.target.value))}
              />
            </label>
            {signatureAtSuggested(mark) ? null : (
              <button type="button" data-testid="signature-reset-place" onClick={resetPlace}>
                Default position
              </button>
            )}
          </div>
        </figure>
      ) : null}
      {mode === 'draw' ? (
        <DrawPad
          onUse={(src) => save({ kind: 'signature', src })}
          onCancel={() => setMode('choose')}
        />
      ) : null}
      {mode === 'camera' ? <CameraPad onUse={(src) => save({ kind: 'photo', src })} onCancel={() => setMode('choose')} /> : null}
      {mode === 'choose' ? (
        <div className="signature-actions">
          <div>
            <p>Photo</p>
            <button type="button" data-testid="signature-add-photo" onClick={() => photoInput.current?.click()}>
              Add photo
            </button>
            <button type="button" data-testid="signature-take-photo" onClick={() => setMode('camera')}>
              Take photo
            </button>
          </div>
          <div>
            <p>Signature</p>
            <button type="button" data-testid="signature-add-file" onClick={() => signatureInput.current?.click()}>
              Add signature
            </button>
            <button type="button" data-testid="signature-draw" onClick={() => setMode('draw')}>
              Draw signature
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p className="signature-error">{error}</p> : null}
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        data-testid="signature-photo-file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void chooseFile(file, 'photo')
        }}
      />
      <input
        ref={signatureInput}
        type="file"
        accept="image/gif,image/png,image/jpeg,image/webp,image/*"
        data-testid="signature-file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          void chooseFile(file, 'signature')
        }}
      />
    </div>
  )
}

function DrawPad({ onUse, onCancel }: { onUse: (src: string) => void; onCancel: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [empty, setEmpty] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const fit = () => {
      if (canvas.clientWidth > 0 && !drawing.current) prepareCanvas(canvas)
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function down(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = event.currentTarget
    prepareCanvas(canvas)
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    try {
      canvas.setPointerCapture(event.pointerId)
    } catch {
      // The pointer can already be gone. The stroke still belongs on the canvas.
    }
    drawing.current = true
    const next = point(event)
    last.current = next
    ctx.beginPath()
    ctx.moveTo(next.x, next.y)
    ctx.lineTo(next.x, next.y)
    ctx.stroke()
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current || !last.current) return
    const ctx = event.currentTarget.getContext('2d')
    if (!ctx) return
    const next = point(event)
    const prev = last.current
    const mid = { x: (prev.x + next.x) / 2, y: (prev.y + next.y) / 2 }
    ctx.quadraticCurveTo(prev.x, prev.y, mid.x, mid.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(mid.x, mid.y)
    last.current = next
  }

  function up() {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    const prev = last.current
    if (ctx && prev && drawing.current) {
      ctx.lineTo(prev.x, prev.y)
      ctx.stroke()
    }
    drawing.current = false
    last.current = null
  }

  function clear() {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight)
    setEmpty(false)
  }

  return (
    <div className="signature-pad">
      <canvas
        ref={canvasRef}
        data-testid="signature-canvas"
        aria-label="Draw a signature"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      {empty ? <p className="signature-error">Draw a signature first.</p> : null}
      <div className="signature-pad-actions">
        <button type="button" onClick={clear}>
          Clear
        </button>
        <button
          type="button"
          data-testid="signature-use"
          onClick={() => {
            const canvas = canvasRef.current
            if (!canvas || !canvasHasInk(canvas)) {
              setEmpty(true)
              return
            }
            onUse(canvas.toDataURL('image/png'))
          }}
        >
          Use signature
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

function CameraPad({ onUse, onCancel }: { onUse: (src: string) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !navigator.mediaDevices?.getUserMedia) {
      setError('A camera is not available. Add a photo instead.')
      return
    }
    let stream: MediaStream | null = null
    let active = true
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' } })
      .then((next) => {
        if (!active) {
          next.getTracks().forEach((track) => track.stop())
          return
        }
        stream = next
        video.srcObject = next
        return video.play()
      })
      .catch(() => {
        if (active) setError('A camera is not available. Add a photo instead.')
      })
    return () => {
      active = false
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  function snap() {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const max = 480
    const scale = Math.min(1, max / video.videoWidth, max / video.videoHeight)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    onUse(canvas.toDataURL('image/jpeg', 0.85))
  }

  return (
    <div className="signature-pad">
      <video ref={videoRef} data-testid="signature-camera" muted playsInline autoPlay />
      {error ? <p className="signature-error">{error}</p> : null}
      <div className="signature-pad-actions">
        <button type="button" data-testid="signature-snap" onClick={snap} disabled={Boolean(error)}>
          Use photo
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  )
}

function placeStyle(place: { x: number; y: number }): { marginLeft: number; marginTop: number; maxWidth: string } {
  const x = Math.max(0, place.x)
  return {
    marginLeft: x,
    marginTop: Math.max(0, place.y),
    maxWidth: `min(220px, calc(100% - ${x}px))`,
  }
}

const DRAW_SCALE = 3

function prepareCanvas(canvas: HTMLCanvasElement) {
  const width = Math.max(canvas.clientWidth, 1)
  const height = Math.max(canvas.clientHeight, 1)
  const nextWidth = Math.round(width * DRAW_SCALE)
  const nextHeight = Math.round(height * DRAW_SCALE)
  const ctx = canvas.getContext('2d', { alpha: true })
  if (!ctx) return
  if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
    canvas.width = nextWidth
    canvas.height = nextHeight
  }
  ctx.setTransform(DRAW_SCALE, 0, 0, DRAW_SCALE, 0, 0)
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#111111'
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
}

function canvasHasInk(canvas: HTMLCanvasElement): boolean {
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let index = 3; index < data.length; index += 4) {
    if (data[index] !== 0) return true
  }
  return false
}

function imageFileToMark(file: File, kind: SignatureMark['kind']): Promise<string> {
  if (kind === 'signature' && isGif(file)) return gifDataUrl(file)
  if (!file.type.startsWith('image/')) return Promise.reject(new Error('Choose an image file.'))
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      const maxWidth = kind === 'photo' ? 480 : 720
      const maxHeight = kind === 'photo' ? 480 : 240
      const scale = Math.min(1, maxWidth / image.width, maxHeight / image.height)
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('Could not read that image.'))
        return
      }
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(kind === 'photo' ? canvas.toDataURL('image/jpeg', 0.85) : canvas.toDataURL('image/png'))
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read that image.'))
    }
    image.src = url
  })
}

function isGif(file: File): boolean {
  return file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif')
}

function gifDataUrl(file: File): Promise<string> {
  if (file.size > 2 * 1024 * 1024) return Promise.reject(new Error('That GIF is too large. Use one under 2 MB.'))
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result
      if (typeof result !== 'string') {
        reject(new Error('Could not read that GIF.'))
        return
      }
      const comma = result.indexOf(',')
      if (comma === -1) {
        reject(new Error('Could not read that GIF.'))
        return
      }
      resolve(`data:image/gif;base64,${result.slice(comma + 1)}`)
    }
    reader.onerror = () => reject(new Error('Could not read that GIF.'))
    reader.readAsDataURL(file)
  })
}
