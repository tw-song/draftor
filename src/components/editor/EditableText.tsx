import { useLayoutEffect, useRef } from 'react'

type Props = {
  value: string
  onChange: (value: string) => void
  label: string
  className?: string
  testId?: string
  placeholder?: string
}

export function EditableText({ value, onChange, label, className, testId, placeholder }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)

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
      onChange={(event) => onChange(event.target.value)}
    />
  )
}
