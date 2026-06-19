import React from 'react'

interface DriverApprovalPendingProps {
  compact?: boolean
  className?: string
}

export function DriverApprovalPending({
  compact = false,
  className = '',
}: DriverApprovalPendingProps): React.JSX.Element {
  const classes = [
    'rounded-lg border border-yellow-200 bg-yellow-50 text-yellow-900',
    compact ? 'px-4 py-3' : 'px-4 py-5 text-center',
    className,
  ].filter(Boolean).join(' ')

  return (
    <div className={classes}>
      <p className="text-sm font-semibold">Awaiting admin approval</p>
      <p className="mt-1 text-sm text-yellow-800">
        You can sign in now, but accepting and managing delivery orders unlocks after an admin approves your driver account.
      </p>
    </div>
  )
}
