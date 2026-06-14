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
        'bg-white rounded-lg border border-water-100/80 shadow-card transition-shadow',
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
      <div className="flex items-center gap-3 sm:gap-4">
        {icon && (
          <div className={['p-3 rounded-lg shrink-0', statIconClasses[color]].join(' ')}>
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-xl font-bold text-gray-800 sm:text-2xl break-words">{value}</p>
        </div>
      </div>
    </Card>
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
