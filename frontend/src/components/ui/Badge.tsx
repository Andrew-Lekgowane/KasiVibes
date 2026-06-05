import React from 'react'

export type BadgeColor = 'gray' | 'blue' | 'green' | 'yellow' | 'red' | 'orange'

export interface BadgeProps {
  color?: BadgeColor
  children: React.ReactNode
  className?: string
}

const colorClasses: Record<BadgeColor, string> = {
  gray:   'bg-gray-100 text-gray-700',
  blue:   'bg-water-100 text-water-700',
  green:  'bg-green-100 text-green-700',
  yellow: 'bg-yellow-100 text-yellow-800',
  red:    'bg-red-100 text-red-700',
  orange: 'bg-orange-100 text-orange-700',
}

export function Badge({ color = 'gray', children, className = '' }: BadgeProps): React.JSX.Element {
  return (
    <span
      className={[
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        colorClasses[color],
        className,
      ].join(' ')}
    >
      {children}
    </span>
  )
}
