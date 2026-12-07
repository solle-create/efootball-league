'use client'

import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { formatAmount } from '@/lib/league/rules'
import type { Club } from '@/lib/league/types'
import { cn } from '@/lib/utils'

export function Coin({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-[9px] font-black leading-none text-primary-foreground ring-2 ring-primary/30',
        className,
      )}
    >
      友
    </span>
  )
}

export function Amount({
  value,
  className,
  coinClassName,
}: {
  value: number
  className?: string
  coinClassName?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-mono tabular-nums', className)}>
      <Coin className={coinClassName} />
      <span>{formatAmount(value)}</span>
      <span className="sr-only">友金</span>
    </span>
  )
}

export function Panel({
  title,
  action,
  children,
  className,
  description,
}: {
  title?: ReactNode
  action?: ReactNode
  description?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-2xl border bg-card p-4 text-card-foreground', className)}>
      {(title || action) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            {title && <h2 className="text-base font-bold text-balance">{title}</h2>}
            {description && <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Pill({
  children,
  tone = 'muted',
  className,
}: {
  children: ReactNode
  tone?: 'muted' | 'gold' | 'red' | 'outline'
  className?: string
}) {
  const tones = {
    muted: 'bg-secondary text-muted-foreground',
    gold: 'bg-primary/15 text-primary',
    red: 'bg-destructive/15 text-destructive',
    outline: 'border text-foreground',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Crest({ club, mine, size = 'md' }: { club?: Club; mine?: boolean; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg border font-mono font-bold tracking-tight',
        size === 'sm' ? 'size-7 text-[10px]' : 'size-9 text-xs',
        mine ? 'border-primary bg-primary/15 text-primary' : 'bg-secondary text-foreground',
      )}
    >
      {club?.short ?? 'OS'}
    </span>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  label: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cn('flex gap-1 overflow-x-auto rounded-xl bg-secondary p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
            value === o.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border bg-card p-0 text-card-foreground backdrop:bg-background/80 backdrop:backdrop-blur-sm sm:m-auto sm:rounded-3xl"
    >
      {open && (
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id={titleId} className="text-lg font-bold text-balance">
                {title}
              </h2>
              {description && <div className="text-xs leading-relaxed text-muted-foreground">{description}</div>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="size-5" />
              <span className="sr-only">關閉</span>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}

export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  hint,
  invalid,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  min?: number
  max?: number
  hint?: ReactNode
  invalid?: boolean
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      <div
        className={cn(
          'flex items-center gap-2 rounded-xl border bg-background px-3 focus-within:ring-2 focus-within:ring-ring/50',
          invalid && 'border-destructive',
        )}
      >
        <span className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-[9px] font-black text-primary-foreground" aria-hidden="true">
          友
        </span>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          step={1}
          min={min}
          max={max}
          value={value}
          aria-invalid={invalid || undefined}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 w-full bg-transparent font-mono text-lg tabular-nums outline-none"
        />
      </div>
      {hint && <div className={cn('text-xs leading-relaxed', invalid ? 'text-destructive' : 'text-muted-foreground')}>{hint}</div>}
    </div>
  )
}

export function Stat({ label, children, tone }: { label: string; children: ReactNode; tone?: 'red' | 'gold' }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl bg-secondary/60 p-3">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span
        className={cn(
          'text-lg font-bold',
          tone === 'red' && 'text-destructive',
          tone === 'gold' && 'text-primary',
        )}
      >
        {children}
      </span>
    </div>
  )
}

export function amountText(value: number) {
  return `${formatAmount(value)} 友金`
}
