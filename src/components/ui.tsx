import { AnimatePresence, animate, motion, useDragControls } from 'motion/react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { THEMES, THEME_KEYS, themeVars, type ThemeKey } from '../lib/themes'
import { prefersReducedMotion, uid } from '../lib/util'
import { Icon } from './Icon'

/* ---------- Hoja modal (abajo en móvil, centrada en escritorio) ---------- */
export function Sheet({
  open,
  onClose,
  title,
  children,
  tall,
}: {
  open: boolean
  onClose: () => void
  title?: ReactNode
  children: ReactNode
  tall?: boolean
}) {
  const controls = useDragControls()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="sheet-wrap"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
        >
          <motion.div
            className={`sheet${tall ? ' tall' : ''}`}
            role="dialog"
            aria-modal="true"
            initial={{ y: '105%' }}
            animate={{ y: 0 }}
            exit={{ y: '105%' }}
            transition={{ type: 'spring', damping: 34, stiffness: 360 }}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 700) onClose()
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-head" onPointerDown={(e) => controls.start(e)}>
              <span className="sheet-grip" />
              <div className="sheet-title-row">
                <h2 className="sheet-title">{title}</h2>
                <button className="icon-btn sm" onClick={onClose} aria-label="Cerrar" onPointerDown={(e) => e.stopPropagation()}>
                  <Icon name="x" size={18} />
                </button>
              </div>
            </div>
            <div className="sheet-body">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ---------- Control segmentado ---------- */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  full,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
  full?: boolean
}) {
  const id = useId()
  return (
    <div className={`seg${full ? ' full' : ''}`} role="tablist">
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="tab"
          aria-selected={o.value === value}
          className={o.value === value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.value === value && (
            <motion.span layoutId={`seg-${id}`} className="seg-pill" transition={{ type: 'spring', damping: 30, stiffness: 420 }} />
          )}
          <span className="seg-label">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/* ---------- Interruptor ---------- */
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} className={`toggle${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}>
      <span className="toggle-text">
        <strong>{label}</strong>
        {hint && <span>{hint}</span>}
      </span>
      <span className="toggle-track">
        <motion.span className="toggle-knob" layout transition={{ type: 'spring', damping: 26, stiffness: 520 }} />
      </span>
    </button>
  )
}

/* ---------- Stepper ---------- */
export function Stepper({ value, onChange, min = 0, max = 999 }: { value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="stepper">
      <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Menos">
        <Icon name="minus" size={16} />
      </button>
      <motion.span key={value} initial={{ scale: 1.35, opacity: 0.4 }} animate={{ scale: 1, opacity: 1 }}>
        {value}
      </motion.span>
      <button onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Más">
        <Icon name="plus" size={16} />
      </button>
    </div>
  )
}

/* ---------- Número animado ---------- */
export function CountUp({ value, format = (n) => String(Math.round(n)) }: { value: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const prev = useRef(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (prefersReducedMotion()) {
      el.textContent = format(value)
      prev.current = value
      return
    }
    const ctrl = animate(prev.current, value, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => (el.textContent = format(v)),
    })
    prev.current = value
    return () => ctrl.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])
  return <span ref={ref}>{format(value)}</span>
}

/* ---------- Avisos ---------- */
interface ToastItem {
  id: string
  text: string
  kind: 'ok' | 'err' | 'info'
}
const useToasts = create<{ items: ToastItem[] }>(() => ({ items: [] }))

export function toast(text: string, kind: ToastItem['kind'] = 'ok') {
  const id = uid()
  useToasts.setState((s) => ({ items: [...s.items.slice(-2), { id, text, kind }] }))
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((t) => t.id !== id) })), 2600)
}

export function Toasts() {
  const items = useToasts((s) => s.items)
  return createPortal(
    <div className="toasts">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout
            className={`toast ${t.kind}`}
            initial={{ opacity: 0, y: -24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.92 }}
            transition={{ type: 'spring', damping: 24, stiffness: 380 }}
          >
            <Icon name={t.kind === 'err' ? 'x' : t.kind === 'info' ? 'spark' : 'check'} size={16} />
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  )
}

/* ---------- Varios ---------- */
export function PageHead({ title, sub, right, back }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; back?: () => void }) {
  return (
    <header className="page-head">
      {back && (
        <button className="icon-btn" onClick={back} aria-label="Volver">
          <Icon name="left" />
        </button>
      )}
      <div className="page-head-text">
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {right && <div className="page-head-right">{right}</div>}
    </header>
  )
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <motion.div className="empty" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
      <div className="empty-orb">
        <Icon name={icon} size={34} stroke={1.5} />
      </div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </motion.div>
  )
}

export function Avatar({ name, theme, size = 36 }: { name: string; theme: ThemeKey; size?: number }) {
  return (
    <span className="avatar" style={{ ...themeVars(theme), width: size, height: size, fontSize: size * 0.42 }}>
      {name.trim().slice(0, 1).toUpperCase() || '?'}
    </span>
  )
}

export function ThemePicker({ value, onChange }: { value: ThemeKey; onChange: (k: ThemeKey) => void }) {
  return (
    <div className="theme-picker">
      {THEME_KEYS.map((k) => (
        <button
          key={k}
          className={`swatch${k === value ? ' on' : ''}`}
          style={themeVars(k)}
          onClick={() => onChange(k)}
          aria-label={THEMES[k].name}
          title={THEMES[k].name}
        />
      ))}
    </div>
  )
}

/** Confirmación en dos toques: el primer toque arma el botón, el segundo ejecuta. */
export function ConfirmButton({ children, onConfirm, className = 'btn danger' }: { children: ReactNode; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <button
      className={`${className}${armed ? ' armed' : ''}`}
      onClick={() => {
        if (armed) onConfirm()
        setArmed(!armed)
      }}
    >
      {armed ? '¿Seguro? Toca otra vez' : children}
    </button>
  )
}

export const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05, delayChildren: 0.04 } },
}
export const rise = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring' as const, damping: 24, stiffness: 300 } },
}
