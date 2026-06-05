'use client'

import React from 'react'

interface ErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function ErrorPage({ error, reset }: ErrorPageProps): React.JSX.Element {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="text-center max-w-md">
        <div className="text-6xl mb-4">⚠️</div>
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Something went wrong</h1>
        <p className="text-gray-500 mb-2 text-sm">{error.message || 'An unexpected error occurred.'}</p>
        {error.digest && (
          <p className="text-xs text-gray-300 mb-6">Error ID: {error.digest}</p>
        )}
        <button
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-lg bg-water-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-water-700 transition-colors"
        >
          Try Again
        </button>
      </div>
    </div>
  )
}
