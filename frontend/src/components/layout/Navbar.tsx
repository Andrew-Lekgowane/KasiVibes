'use client'

import React, { useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { FeedbackModal } from '@/components/feedback/FeedbackModal'

interface NavbarProps {
  title?: string
  onMenuToggle: () => void
}

export function Navbar({ title, onMenuToggle }: NavbarProps) {
  const { user } = useAuth()
  const [feedbackOpen, setFeedbackOpen] = useState(false)

  return (
    <>
      <header className="h-14 shrink-0 border-b border-white/70 bg-white/75 px-4 shadow-sm backdrop-blur-xl flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          {/* Hamburger — mobile only */}
          <button
            onClick={onMenuToggle}
            className="lg:hidden p-1.5 rounded-lg text-gray-500 hover:bg-white/80 hover:text-water-700 transition-colors shrink-0"
            aria-label="Open menu"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 className="text-base font-bold text-navy-950 truncate">{title ?? 'Dashboard'}</h1>
        </div>

        {user && (
          <div className="flex items-center gap-2 shrink-0 ml-3">
            {/* Feedback button */}
            <button
              onClick={() => setFeedbackOpen(true)}
              title="Give Feedback"
              className="p-1.5 rounded-lg text-gray-500 hover:bg-white/80 hover:text-water-700 transition-colors"
              aria-label="Give feedback"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </button>

            {/* User avatar */}
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-primary-500 via-water-500 to-navy-800 flex items-center justify-center text-white text-sm font-semibold shrink-0 shadow-water">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm font-medium text-navy-800 hidden sm:block max-w-[120px] truncate">{user.name}</span>
          </div>
        )}
      </header>

      <FeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </>
  )
}
