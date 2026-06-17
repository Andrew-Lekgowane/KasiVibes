'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { PlatformPaymentAccountCard } from '@/components/payments/PlatformPaymentAccountCard'
import { driverApi, getErrorMessage } from '@/lib/api'
import toast from 'react-hot-toast'

function fmt(n: number) {
  return `R ${(n ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

interface SubmitPaymentModalProps {
  open: boolean
  onClose: () => void
  onDone: () => void
  balanceOwed: number
  pendingAmount: number
}

export function SubmitPaymentModal({
  open,
  onClose,
  onDone,
  balanceOwed,
  pendingAmount,
}: SubmitPaymentModalProps): React.JSX.Element {
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const remainingToSubmit = Math.max(0, balanceOwed - pendingAmount)

  useEffect(() => {
    if (open) {
      setAmount(remainingToSubmit > 0 ? remainingToSubmit.toFixed(2) : '')
      setNote('')
      setFile(null)
    }
  }, [open, remainingToSubmit])

  async function handleSubmit() {
    if (balanceOwed <= 0) {
      toast.error('You have no outstanding balance — nothing to submit.')
      return
    }

    if (remainingToSubmit <= 0) {
      toast.error('You already have a pending submission covering your balance.')
      return
    }

    const num = parseFloat(amount)
    if (isNaN(num) || num <= 0) {
      toast.error('Enter a valid amount.')
      return
    }

    if (num > remainingToSubmit + 0.01) {
      toast.error(`You can submit at most ${fmt(remainingToSubmit)}.`)
      return
    }

    setSaving(true)
    try {
      const formData = new FormData()
      formData.append('amount', String(num))
      if (note.trim()) formData.append('driver_note', note.trim())
      if (file) formData.append('proof', file)

      await driverApi.submitPayment(formData)
      toast.success('Payment submitted! Admin will review it shortly.')
      onDone()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const cannotSubmit = balanceOwed <= 0 || remainingToSubmit <= 0

  return (
    <Modal open={open} onClose={onClose} title="Submit EFT Payment Proof" maxWidth="lg">
      <div className="space-y-4">
        <p className="-mt-1 text-sm text-gray-500">
          Signal to the admin that you have made a payment towards your outstanding balance.
        </p>

        <PlatformPaymentAccountCard
          amount={fmt(balanceOwed)}
          reference="Your driver name or phone number"
        />

        {balanceOwed <= 0 && (
          <div className="rounded-lg border border-green-100 bg-green-50 px-3 py-2">
            <p className="text-xs font-semibold text-green-600">No outstanding balance</p>
            <p className="text-sm text-green-700">
              You don&apos;t owe the system anything right now, so there&apos;s nothing to submit.
            </p>
          </div>
        )}

        {balanceOwed > 0 && (
          <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2">
            <p className="text-xs text-red-500">Current balance owed</p>
            <p className="text-lg font-bold text-red-700">{fmt(balanceOwed)}</p>
            {pendingAmount > 0 && (
              <p className="mt-1 text-xs text-gray-500">
                Already pending review: <span className="font-semibold">{fmt(pendingAmount)}</span>
                {' · '}
                Still submittable: <span className="font-semibold">{fmt(remainingToSubmit)}</span>
              </p>
            )}
          </div>
        )}

        {balanceOwed > 0 && remainingToSubmit <= 0 && (
          <div className="rounded-lg border border-yellow-100 bg-yellow-50 px-3 py-2">
            <p className="text-xs font-semibold text-yellow-700">Already submitted</p>
            <p className="text-sm text-yellow-800">
              You already have a pending submission covering what you owe. Please wait for the admin
              to review it — you can&apos;t submit the same amount twice.
            </p>
          </div>
        )}

        <Input
          label="Amount Paid"
          type="number"
          value={amount}
          placeholder="0.00"
          onChange={(e) => setAmount(e.target.value)}
          disabled={cannotSubmit}
        />

        <div>
          <label className="mb-1 block text-sm font-medium text-gray-700">
            Proof of Payment <span className="font-normal text-gray-400">(optional)</span>
          </label>
          <input
            ref={fileRef}
            type="file"
            accept=".jpg,.jpeg,.png,.pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            disabled={cannotSubmit}
            className="w-full cursor-pointer text-sm text-gray-500 file:mr-3 file:rounded-lg
                       file:border-0 file:bg-water-50 file:px-4 file:py-2 file:text-sm file:font-medium
                       file:text-water-700 hover:file:bg-water-100 disabled:cursor-not-allowed disabled:opacity-50"
          />
          <p className="mt-1 text-xs text-gray-400">JPG, PNG, or PDF — max 10 MB</p>
        </div>

        <Textarea
          label="Note (optional)"
          value={note}
          placeholder="e.g. Paid via EFT, reference #12345"
          onChange={(e) => setNote(e.target.value)}
          disabled={cannotSubmit}
        />

        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <Button
            className="flex-1"
            loading={saving}
            disabled={cannotSubmit}
            onClick={() => void handleSubmit()}
          >
            Submit Payment
          </Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  )
}
