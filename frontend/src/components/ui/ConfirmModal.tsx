'use client'

import React from 'react'
import { Modal } from './Modal'
import { Button } from './Button'

interface ConfirmModalProps {
  open: boolean
  onConfirm: () => void
  onCancel: () => void
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'primary' | 'danger'
  loading?: boolean
}

export function ConfirmModal({
  open,
  onConfirm,
  onCancel,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel  = 'Cancel',
  variant      = 'primary',
  loading      = false,
}: ConfirmModalProps): React.JSX.Element | null {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="sm">
      <div className="space-y-5">
        <p className="text-sm text-gray-600">{message}</p>
        <div className="flex gap-3">
          <Button
            className="flex-1"
            variant={variant}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
          <Button
            className="flex-1"
            variant="secondary"
            disabled={loading}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
