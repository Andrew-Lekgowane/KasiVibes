import React from 'react'

interface BrandLogoProps {
  compact?: boolean
  inverse?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const sizeClasses = {
  sm: { mark: 'h-9 w-9', icon: 'h-5 w-5', name: 'text-sm', tagline: 'text-[10px]' },
  md: { mark: 'h-11 w-11', icon: 'h-6 w-6', name: 'text-lg', tagline: 'text-[11px]' },
  lg: { mark: 'h-14 w-14', icon: 'h-8 w-8', name: 'text-2xl', tagline: 'text-xs' },
}

export function BrandLogo({ compact = false, inverse = false, size = 'md' }: BrandLogoProps): React.JSX.Element {
  const classes = sizeClasses[size]

  return (
    <div className="flex items-center gap-3">
      <div
        className={[
          'flex shrink-0 items-center justify-center rounded-xl shadow-water',
          classes.mark,
          inverse ? 'bg-white text-water-700' : 'bg-gradient-to-br from-water-500 to-navy-700 text-white',
        ].join(' ')}
      >
        <svg className={classes.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path
            d="M9.25 3.4C7.15 6.05 4.2 9.5 4.2 12.68a5.05 5.05 0 0 0 10.1 0C14.3 9.5 11.35 6.05 9.25 3.4Z"
            fill="currentColor"
          />
          <path
            d="M15.85 8.15c-1.55 1.96-3.72 4.5-3.72 6.84a3.72 3.72 0 1 0 7.44 0c0-2.34-2.17-4.88-3.72-6.84Z"
            fill="currentColor"
            opacity="0.92"
          />
          <path
            d="M7.05 12.65a2.34 2.34 0 0 0 4.12 1.5M11.08 11.42 9.25 8.68l-1.84 2.74a1.83 1.83 0 1 0 3.67 0ZM14.45 15.02a1.68 1.68 0 0 0 2.98 1.08"
            stroke={inverse ? '#0A4AD8' : 'white'}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.45"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className={['font-black tracking-normal leading-none', classes.name, inverse ? 'text-white' : 'text-navy-950'].join(' ')}>
            WaterDrops
          </p>
          <p className={['mt-1 font-bold uppercase tracking-[0.18em]', classes.tagline, inverse ? 'text-water-100' : 'text-water-600'].join(' ')}>
            Water. Delivered. Easy.
          </p>
        </div>
      )}
    </div>
  )
}
