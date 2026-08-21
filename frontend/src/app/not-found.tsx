import React from 'react'
import Link from 'next/link'

export default function NotFound(): React.JSX.Element {
  return (
    <div className="flex min-h-screen items-center justify-center bg-water-surface p-4">
      <div className="glass-panel max-w-md rounded-lg p-6 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-lg bg-gradient-to-br from-primary-500 via-water-500 to-navy-800 text-3xl font-black text-white shadow-water">
          K
        </div>
        <h1 className="text-3xl font-bold text-gray-800 mb-2">404 — Page Not Found</h1>
        <p className="text-gray-500 mb-6">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg bg-water-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-water-700 transition-colors"
        >
          Go Home
        </Link>
      </div>
    </div>
  )
}
