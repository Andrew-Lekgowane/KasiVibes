import React from 'react'

// ─── Card ─────────────────────────────────────────────────────────────────────

interface CardProps {
  children: React.ReactNode
  className?: string
  padding?: boolean
}

export function Card({ children, className = '', padding = true }: CardProps): React.JSX.Element {
  return (
    <div
      className={[
        'rounded-lg border border-white/70 bg-white/75 shadow-card backdrop-blur-xl transition-shadow',
        padding ? 'p-4 sm:p-5' : '',
        className,
      ].join(' ')}
    >
      {children}
    </div>
  )
}

// ─── StatCard ─────────────────────────────────────────────────────────────────

type StatColor = 'blue' | 'green' | 'yellow' | 'red' | 'gray' | 'orange'

interface StatCardProps {
  label: string
  value: string | number
  icon?: React.ReactNode
  color?: StatColor
}

const statIconClasses: Record<StatColor, string> = {
  blue:   'bg-water-50 text-water-700',
  green:  'bg-green-50 text-green-600',
  yellow: 'bg-yellow-50 text-yellow-600',
  red:    'bg-red-50 text-red-600',
  gray:   'bg-gray-50 text-gray-600',
  orange: 'bg-orange-50 text-orange-600',
}

export function StatCard({ label, value, icon, color = 'blue' }: StatCardProps): React.JSX.Element {
  return (
    <Card>
      <div className="flex items-center gap-2.5 sm:gap-3">
        {icon && (
          <div className={['p-2 rounded-lg shrink-0 sm:p-2.5', statIconClasses[color]].join(' ')}>
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-xs text-gray-500 sm:text-sm">{label}</p>
          <p className="text-lg font-bold text-gray-800 sm:text-xl break-words">{value}</p>
        </div>
      </div>
    </Card>
  )
}

// ─── CompactStatGrid ─────────────────────────────────────────────────────────

interface CompactStatItem {
  label: string
  mobileLabel?: string
  value: string | number
  color?: StatColor
}

interface CompactStatGridProps {
  items: CompactStatItem[]
  className?: string
}

const compactStatClasses: Record<StatColor, string> = {
  blue:   'border-water-100 bg-water-50/80 text-water-700',
  green:  'border-green-100 bg-green-50/80 text-green-700',
  yellow: 'border-yellow-100 bg-yellow-50/70 text-yellow-700',
  red:    'border-red-100 bg-red-50/80 text-red-700',
  gray:   'border-slate-200 bg-slate-50 text-slate-700',
  orange: 'border-orange-100 bg-orange-50/80 text-orange-700',
}

export function CompactStatGrid({ items, className = 'grid-cols-3' }: CompactStatGridProps): React.JSX.Element {
  return (
    <div className={['grid gap-1.5 sm:gap-2', className].join(' ')}>
      {items.map((item) => (
        <div
          key={item.label}
          className={[
            'rounded-lg border px-2 py-1.5 text-center shadow-card sm:px-3 sm:py-2',
            compactStatClasses[item.color ?? 'blue'],
          ].join(' ')}
        >
          <p className="text-base font-bold leading-none sm:text-xl">{item.value}</p>
          <p className="mt-0.5 text-[9px] font-medium leading-tight text-gray-600 sm:text-xs">
            {item.mobileLabel ? (
              <>
                <span className="sm:hidden">{item.mobileLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </>
            ) : (
              item.label
            )}
          </p>
        </div>
      ))}
    </div>
  )
}

// ─── EmptyState ───────────────────────────────────────────────────────────────

interface EmptyStateProps {
  emoji?: string
  title: string
  description?: string
  action?: React.ReactNode
}

export function EmptyState({ emoji = '📦', title, description, action }: EmptyStateProps): React.JSX.Element {
  return (
    <Card>
      <div className="flex flex-col items-center justify-center py-10 text-center gap-3">
        <span className="text-4xl" role="img" aria-label={title}>{emoji}</span>
        <p className="font-medium text-gray-700">{title}</p>
        {description && <p className="text-sm text-gray-400 max-w-xs">{description}</p>}
        {action && <div className="mt-2">{action}</div>}
      </div>
    </Card>
  )
}

// ─── SectionHeader ────────────────────────────────────────────────────────────

interface SectionHeaderProps {
  title: string
  action?: React.ReactNode
}

export function SectionHeader({ title, action }: SectionHeaderProps): React.JSX.Element {
  return (
    <div className="flex items-center justify-between mb-3">
      <h3 className="font-semibold text-gray-700">{title}</h3>
      {action}
    </div>
  )
}
