import React from 'react'

interface BrandLogoProps {
  compact?: boolean
  inverse?: boolean
  size?: 'sm' | 'md' | 'lg'
  hideTaglineOnMobile?: boolean
}

const sizeClasses = {
  sm: { mark: 'h-9 w-9', letter: 'text-lg', name: 'text-sm', tagline: 'text-[10px]' },
  md: { mark: 'h-11 w-11', letter: 'text-xl', name: 'text-lg', tagline: 'text-[11px]' },
  lg: { mark: 'h-14 w-14', letter: 'text-3xl', name: 'text-2xl', tagline: 'text-xs' },
}

export function BrandLogo({ compact = false, inverse = false, size = 'md', hideTaglineOnMobile = false }: BrandLogoProps): React.JSX.Element {
  const classes = sizeClasses[size]

  return (
    <div className="flex items-center gap-3">
      <div
        className={[
          'relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-water',
          classes.mark,
          inverse ? 'bg-white text-water-700' : 'bg-gradient-to-br from-primary-500 via-water-500 to-navy-800 text-white',
        ].join(' ')}
      >
        <span className={['relative z-10 font-black leading-none', classes.letter].join(' ')}>K</span>
        <span className={['absolute right-1 top-1 h-2 w-2 rounded-full', inverse ? 'bg-primary-500' : 'bg-sun-300'].join(' ')} />
        <span className={['absolute bottom-2 h-1.5 w-6 rounded-full', inverse ? 'bg-water-100' : 'bg-white/50'].join(' ')} />
      </div>
      {!compact && (
        <div className="min-w-0">
          <p className={['font-black tracking-normal leading-none', classes.name, inverse ? 'text-white' : 'text-navy-950'].join(' ')}>
            KasiVibes
          </p>
          <p className={['mt-1 font-bold uppercase tracking-[0.18em]', classes.tagline, hideTaglineOnMobile ? 'hidden sm:block' : '', inverse ? 'text-water-100' : 'text-water-600'].join(' ')}>
            Local. Delivered. Fast.
          </p>
        </div>
      )}
    </div>
  )
}
