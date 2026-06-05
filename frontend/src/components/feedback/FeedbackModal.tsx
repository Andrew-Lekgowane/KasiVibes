'use client'

import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { feedbackApi, getErrorMessage } from '@/lib/api'
import type { FeedbackType } from '@/lib/types'

const TYPES: { value: FeedbackType; label: string; emoji: string; desc: string }[] = [
  { value: 'feedback',   label: 'General Feedback', emoji: '💬', desc: 'Share how you feel about the app' },
  { value: 'suggestion', label: 'Suggestion',        emoji: '💡', desc: 'Suggest a new feature or improvement' },
  { value: 'bug',        label: 'Report a Bug',      emoji: '🐛', desc: 'Something is not working as expected' },
]

interface FeedbackModalProps {
  open: boolean
  onClose: () => void
}

export function FeedbackModal({ open, onClose }: FeedbackModalProps) {
  const [type,    setType]    = useState<FeedbackType>('feedback')
  const [message, setMessage] = useState('')
  const [saving,  setSaving]  = useState(false)
  const [done,    setDone]    = useState(false)

  function reset() {
    setType('feedback')
    setMessage('')
    setDone(false)
  }

  function handleClose() {
    onClose()
    setTimeout(reset, 300) // reset after close animation
  }

  async function handleSubmit() {
    if (message.trim().length < 10) {
      toast.error('Please write at least 10 characters.')
      return
    }
    setSaving(true)
    try {
      await feedbackApi.submit(type, message.trim())
      setDone(true)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="Share Feedback" maxWidth="sm">
      {done ? (
        /* ── Thank-you state ── */
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <span className="text-5xl">🙏</span>
          <div>
            <p className="font-semibold text-gray-800 text-lg">Thank you!</p>
            <p className="text-sm text-gray-500 mt-1">
              Your feedback helps us improve WaterDrops for everyone.
            </p>
          </div>
          <div className="flex gap-3 w-full mt-2">
            <Button className="flex-1" onClick={() => { reset() }}>Send Another</Button>
            <Button className="flex-1" variant="secondary" onClick={handleClose}>Close</Button>
          </div>
        </div>
      ) : (
        /* ── Form ── */
        <div className="space-y-4">
          <p className="text-sm text-gray-500 -mt-1">
            We read every submission. No spam, no pressure — just share when you want.
          </p>

          {/* Type selector */}
          <div className="grid grid-cols-3 gap-2">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setType(t.value)}
                className={[
                  'flex flex-col items-center gap-1 px-2 py-3 rounded-xl border-2 text-center transition-all',
                  type === t.value
                    ? 'border-water-500 bg-water-50'
                    : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50',
                ].join(' ')}
              >
                <span className="text-xl">{t.emoji}</span>
                <span className={['text-xs font-medium leading-tight', type === t.value ? 'text-water-700' : 'text-gray-600'].join(' ')}>
                  {t.label}
                </span>
              </button>
            ))}
          </div>

          {/* Message */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1.5">
              {TYPES.find((t) => t.value === type)?.desc}
            </label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your message here…"
              maxLength={2000}
              className="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl resize-none
                         focus:outline-none focus:ring-2 focus:ring-water-500 focus:border-water-500
                         placeholder:text-gray-300"
            />
            <p className="text-right text-xs text-gray-300 mt-1">{message.length} / 2000</p>
          </div>

          <div className="flex gap-2 pt-1">
            <Button className="flex-1" loading={saving} onClick={() => void handleSubmit()}>
              Submit
            </Button>
            <Button className="flex-1" variant="secondary" disabled={saving} onClick={handleClose}>
              Maybe Later
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
