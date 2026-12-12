import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react'
import { CheckIcon, ChevronDownIcon } from './icons'

interface Props {
  label: string
  trigger: ReactNode
  align?: 'left' | 'center' | 'right'
  iconOnly?: boolean
  active?: boolean
  children: (close: () => void) => ReactNode
}

// Use ordinary buttons in tab order so a popover can contain both simple
// choices and compound controls (timer presets, confirmation, etc.).
export function Dropdown({ label, trigger, align = 'right', iconOnly, active, children }: Props) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()

  function close() {
    setOpen(false)
    button.current?.focus({ preventScroll: true })
  }

  useLayoutEffect(() => {
    const el = panel.current
    const anchor = button.current
    if (!el || !anchor) return
    const position = () => {
      const rect = anchor.getBoundingClientRect()
      const below = window.innerHeight - rect.bottom - 16
      const above = rect.top - 16
      const up = below < el.scrollHeight && above > below
      el.classList.toggle('above', up)
      el.style.maxHeight = Math.max(80, up ? above : below) + 'px'
    }
    const observer = new ResizeObserver(position)
    observer.observe(el)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    position()
    el.querySelector('button')?.focus({ preventScroll: true })
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open])

  return (
    <div
      className="dropdown"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) close()
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button
        ref={button}
        className={iconOnly ? 'icon-btn' : 'control-btn' + (active ? ' active' : '')}
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {trigger}
        {!iconOnly && <ChevronDownIcon size={14} />}
      </button>
      {open && (
        <>
          {/* Dismissing a menu must never activate a power or step button underneath. */}
          <div className="dismiss" onClick={close} />
          <div className={'popup ' + align} id={id} ref={panel} role="group" aria-label={label}>
            {children(close)}
          </div>
        </>
      )}
    </div>
  )
}

export function Choice({
  selected,
  children,
  onClick,
}: {
  selected: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button className="option" aria-pressed={selected} onClick={onClick}>
      {children}
      {selected && <CheckIcon size={17} className="check" />}
    </button>
  )
}
