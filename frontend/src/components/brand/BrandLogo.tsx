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
            d="M12 2.75C9.4 6.03 5.75 10.27 5.75 14.2a6.25 6.25 0 0 0 12.5 0C18.25 10.27 14.6 6.03 12 2.75Z"
            fill="currentColor"
          />
          <path
            d="M9.3 14.15a3.24 3.24 0 0 0 5.73 2.08M15.05 12.45 12 7.9l-3.05 4.55a3.03 3.03 0 1 0 6.1 0Z"
            stroke={inverse ? '#0A4AD8' : 'white'}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.7"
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
