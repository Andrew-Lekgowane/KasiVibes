import React from 'react'
import { Button } from './Button'

interface PaginationProps {
  currentPage: number
  lastPage: number
  total?: number
  onPrev: () => void
  onNext: () => void
}

export function Pagination({
  currentPage,
  lastPage,
  total,
  onPrev,
  onNext,
}: PaginationProps): React.JSX.Element | null {
  if (lastPage <= 1) return null

  return (
    <div className="flex items-center justify-between pt-3 border-t border-gray-100">
      <span className="text-xs text-gray-400">
        {total !== undefined && `${total} total · `}
        Page {currentPage} of {lastPage}
      </span>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={currentPage === 1} onClick={onPrev}>
          Previous
        </Button>
        <Button variant="secondary" size="sm" disabled={currentPage === lastPage} onClick={onNext}>
          Next
        </Button>
      </div>
    </div>
  )
}
