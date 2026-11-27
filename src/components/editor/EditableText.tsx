import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { EmojiPicker } from './EmojiPicker'

type Props = {
  value: string
  onChange: (value: string) => void
  label: string
  className?: string
  testId?: string
  placeholder?: string
  onKeyDown?: (event: KeyboardEvent<HTMLTextAreaElement>) => void
}

export function EditableText({ value, onChange, label, className, testId, placeholder, onKeyDown }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const caret = useRef({ start: 0, end: 0 })
  const inline = className?.split(' ').includes('inline') ?? false

  function rememberCaret() {
    const element = ref.current
    if (!element) return
    caret.current = { start: element.selectionStart ?? value.length, end: element.selectionEnd ?? value.length }
  }

  function insertEmoji(emoji: string) {
    const { start, end } = caret.current
    const next = `${value.slice(0, start)}${emoji}${value.slice(end)}`
    const cursor = start + emoji.length
    caret.current = { start: cursor, end: cursor }
    onChange(next)
    requestAnimationFrame(() => {
      const element = ref.current
      if (!element) return
      element.focus()
      element.setSelectionRange(cursor, cursor)
    })
  }

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const resize = () => {
      element.style.height = '0px'
      element.style.height = `${element.scrollHeight}px`
    }
    resize()
    const paper = element.closest('.paper')
    let width = paper?.getBoundingClientRect().width ?? 0
    const onResize = () => {
      const nextWidth = paper?.getBoundingClientRect().width ?? 0
      if (nextWidth === width) return
      width = nextWidth
      resize()
    }
    const resizeObserver = new ResizeObserver(onResize)
    const spacingObserver = new MutationObserver(resize)
    if (paper) {
      resizeObserver.observe(paper)
      spacingObserver.observe(paper, { attributes: true, attributeFilter: ['data-spacing'] })
    }
    return () => {
      resizeObserver.disconnect()
      spacingObserver.disconnect()
    }
  }, [value])

  return (
    <div className={inline ? 'emoji-field is-inline' : 'emoji-field'}>
      <textarea
        ref={ref}
        aria-label={label}
        placeholder={placeholder}
        data-testid={testId}
        className={className ? `editable ${className}` : 'editable'}
        value={value}
        rows={1}
        spellCheck
        autoComplete="off"
        autoCorrect="off"
        onBlur={rememberCaret}
        onSelect={rememberCaret}
        onKeyUp={rememberCaret}
        onClick={rememberCaret}
        onKeyDown={onKeyDown}
        onChange={(event) => {
          caret.current = { start: event.target.selectionStart ?? event.target.value.length, end: event.target.selectionEnd ?? event.target.value.length }
          onChange(event.target.value)
        }}
      />
      <EmojiPicker onPick={insertEmoji} />
    </div>
  )
}
