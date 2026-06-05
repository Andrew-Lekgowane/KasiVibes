'use client'

import React, { useState } from 'react'
import { Modal } from './Modal'
import { Button } from './Button'
import type { ButtonVariant } from './Button'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ActionItem {
  label: string
  variant?: ButtonVariant
  icon?: React.ReactNode
  onClick: () => void | Promise<void>
  loading?: boolean
  disabled?: boolean
  /** Hide this action completely (useful for conditional actions) */
  hidden?: boolean
}

interface ActionsMenuProps {
  /** Primary label shown in the modal header */
  title: string
  /** Secondary label shown below the title */
  subtitle?: string
  /** The actions to list */
  actions: ActionItem[]
  /** Extra info rows rendered above the action buttons */
  meta?: { label: string; value: React.ReactNode }[]
}

// ─── Three-dot trigger button (horizontal) ───────────────────────────────────

export function DotsButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-gray-400
                 hover:text-gray-700 hover:bg-gray-100 transition-colors focus:outline-none
                 focus:ring-2 focus:ring-water-500"
      aria-label="More actions"
    >
      {/* Three horizontal dots */}
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
        <circle cx="5"  cy="12" r="1.5" />
        <circle cx="12" cy="12" r="1.5" />
        <circle cx="19" cy="12" r="1.5" />
      </svg>
    </button>
  )
}

// ─── The modal that opens from the dots ──────────────────────────────────────

function ActionsModal({
  open,
  onClose,
  title,
  subtitle,
  meta,
  actions,
}: ActionsMenuProps & { open: boolean; onClose: () => void }) {
  const visible = actions.filter((a) => !a.hidden)

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="sm">
      <div className="space-y-4">
        {/* Subtitle */}
        {subtitle && (
          <p className="text-sm text-gray-500 -mt-1">{subtitle}</p>
        )}

        {/* Meta rows */}
        {meta && meta.length > 0 && (
          <div className="bg-gray-50 rounded-xl px-4 py-3 grid grid-cols-2 gap-x-4 gap-y-2">
            {meta.map((row) => (
              <div key={row.label}>
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">{row.label}</p>
                <div className="text-sm font-medium text-gray-700">{row.value}</div>
              </div>
            ))}
          </div>
        )}

        {/* Action buttons */}
        <div className="space-y-2 pt-1">
          {visible.map((action) => (
            <Button
              key={action.label}
              variant={action.variant ?? 'secondary'}
              size="md"
              loading={action.loading}
              disabled={action.disabled}
              className="w-full justify-start gap-3"
              onClick={async () => {
                await action.onClick()
                // Close modal after action unless it stays open due to confirm dialogs
                if (!action.loading) onClose()
              }}
            >
              {action.icon && (
                <span className="shrink-0 opacity-70">{action.icon}</span>
              )}
              {action.label}
            </Button>
          ))}
        </div>

        {/* Close */}
        <Button variant="ghost" size="sm" className="w-full text-gray-400" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  )
}

// ─── Compound component ───────────────────────────────────────────────────────

/**
 * Drop-in replacement for inline action button groups in tables.
 * Renders a single "⋮" button — clicking opens a modal listing all actions.
 */
export function ActionsMenu(props: ActionsMenuProps) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <DotsButton onClick={() => setOpen(true)} />
      <ActionsModal
        {...props}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
