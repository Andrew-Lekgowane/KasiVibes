'use client'

import React, { useState } from 'react'
import toast from 'react-hot-toast'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { supportApi, getErrorMessage } from '@/lib/api'
import type { SupportPriority } from '@/lib/types'

const PRIORITIES: { value: SupportPriority; label: string; desc: string; color: string }[] = [
  { value: 'low',    label: 'Low',    desc: 'General question',     color: 'border-gray-200 hover:border-gray-300' },
  { value: 'medium', label: 'Medium', desc: 'Something is unclear', color: 'border-gray-200 hover:border-gray-300' },
  { value: 'high',   label: 'High',   desc: 'Urgent issue',         color: 'border-gray-200 hover:border-gray-300' },
]

const SELECTED_COLOR: Record<SupportPriority, string> = {
  low:    'border-green-400 bg-green-50',
  medium: 'border-yellow-400 bg-yellow-50',
  high:   'border-red-400 bg-red-50',
}

interface SupportModalProps {
  open: boolean
  onClose: () => void
  onSubmitted?: () => void
}

export function SupportModal({ open, onClose, onSubmitted }: SupportModalProps) {
  const [subject,  setSubject]  = useState('')
  const [message,  setMessage]  = useState('')
  const [priority, setPriority] = useState<SupportPriority>('medium')
  const [saving,   setSaving]   = useState(false)
  const [done,     setDone]     = useState(false)

  function reset() {
    setSubject('')
    setMessage('')
    setPriority('medium')
    setDone(false)
  }

  function handleClose() {
    onClose()
    setTimeout(reset, 300)
  }

  async function handleSubmit() {
    if (subject.trim().length < 5) {
      toast.error('Subject must be at least 5 characters.')
      return
    }
    if (message.trim().length < 10) {
      toast.error('Please describe your issue in at least 10 characters.')
      return
    }
    setSaving(true)
    try {
      await supportApi.submit(subject.trim(), message.trim(), priority)
      setDone(true)
      onSubmitted?.()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="Contact Support" maxWidth="md">
      {done ? (
        <div className="flex flex-col items-center gap-4 py-4 text-center">
          <span className="text-5xl">✅</span>
          <div>
            <p className="font-semibold text-gray-800 text-lg">Ticket submitted!</p>
            <p className="text-sm text-gray-500 mt-1">
              We'll review your request and get back to you as soon as possible.
            </p>
          </div>
          <div className="flex gap-3 w-full mt-2">
            <Button className="flex-1" onClick={() => { reset() }}>Submit Another</Button>
            <Button className="flex-1" variant="secondary" onClick={handleClose}>Close</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-gray-500 -mt-1">
            Describe your issue and we'll get back to you as soon as possible.
          </p>

          {/* Priority */}
          <div>
            <p className="text-xs font-medium text-gray-600 mb-2">Priority</p>
            <div className="grid grid-cols-3 gap-2">
              {PRIORITIES.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPriority(p.value)}
                  className={[
                    'flex flex-col items-center gap-1 px-2 py-3 rounded-xl border-2 text-center transition-all',
                    priority === p.value ? SELECTED_COLOR[p.value] : p.color,
                  ].join(' ')}
                >
                  <span className={[
                    'text-xs font-semibold',
                    priority === p.value
                      ? p.value === 'low' ? 'text-green-700' : p.value === 'medium' ? 'text-yellow-700' : 'text-red-700'
                      : 'text-gray-600',
                  ].join(' ')}>
                    {p.label}
                  </span>
                  <span className="text-xs text-gray-400 leading-tight">{p.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Subject */}
          <Input
            label="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief summary of your issue"
            maxLength={150}
          />

          {/* Message */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
            <textarea
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your issue in detail…"
              maxLength={3000}
              className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg resize-none
                         focus:outline-none focus:ring-2 focus:ring-water-500 focus:border-water-500
                         placeholder:text-gray-300"
            />
            <p className="text-right text-xs text-gray-300 mt-1">{message.length} / 3000</p>
          </div>

          <div className="flex gap-2 pt-1">
            <Button className="flex-1" loading={saving} onClick={() => void handleSubmit()}>
              Submit Ticket
            </Button>
            <Button className="flex-1" variant="secondary" disabled={saving} onClick={handleClose}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
