'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { DriverPayment, PaginatedResponse, PaymentStatus } from '@/lib/types'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? ''

function fmt(n: number) {
  return `R ${n.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function getProofUrl(payment: DriverPayment): string | null {
  const apiBase = API_URL.replace(/\/+$/, '')

  if (payment.proof_file) {
    const proofPath = payment.proof_file.replace(/^\/+/, '').replace(/^storage\//, '')
    return apiBase ? `${apiBase}/storage/${proofPath}` : `/storage/${proofPath}`
  }

  if (payment.proof_file_url) {
    if (!apiBase) return payment.proof_file_url

    try {
      const proofUrl = new URL(payment.proof_file_url)
      const storageIndex = proofUrl.pathname.indexOf('/storage/')

      if (storageIndex >= 0) {
        return `${apiBase}${proofUrl.pathname.slice(storageIndex)}${proofUrl.search}`
      }
    } catch {
      // Keep the API-provided value if it is not a standard absolute URL.
    }

    return payment.proof_file_url
  }

  return null
}

function ProofPreview({
  proofUrl,
  proofType,
}: {
  proofUrl: string
  proofType: string | null
}) {
  const isPdfProof = proofType === 'pdf'

  return (
    <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-3 py-2">
        <p className="text-xs font-semibold text-gray-600">
          {isPdfProof ? 'PDF proof' : 'Image proof'}
        </p>
        <a
          href={proofUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-water-500 hover:underline"
        >
          Open in new tab
        </a>
      </div>
      {isPdfProof ? (
        <object
          data={proofUrl}
          type="application/pdf"
          className="h-[420px] w-full bg-gray-50"
          aria-label="Payment proof PDF"
        >
          <div className="flex h-32 items-center justify-center px-4 text-center text-sm text-gray-500">
            PDF preview is unavailable in this browser. Use the link above to open the proof.
          </div>
        </object>
      ) : (
        <div className="max-h-[420px] overflow-auto bg-gray-50 p-2">
          <img
            src={proofUrl}
            alt="Payment proof"
            className="mx-auto max-h-[390px] max-w-full rounded object-contain"
          />
        </div>
      )}
    </div>
  )
}

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_OPTIONS: SelectOption[] = [
  { value: '',          label: 'All Statuses'   },
  { value: 'pending',   label: '🟡 Pending'     },
  { value: 'confirmed', label: '🟢 Confirmed'   },
  { value: 'rejected',  label: '🔴 Rejected'    },
]

const STATUS_BADGE: Record<PaymentStatus, { color: 'yellow' | 'green' | 'red'; label: string }> = {
  pending:   { color: 'yellow', label: 'Pending'   },
  confirmed: { color: 'green',  label: 'Confirmed' },
  rejected:  { color: 'red',    label: 'Rejected'  },
}

// ─── Proof Preview Modal ─────────────────────────────────────────────────────

function ProofPreviewModal({
  payment,
  onClose,
}: {
  payment: DriverPayment
  onClose: () => void
}) {
  const proofUrl = getProofUrl(payment)

  return (
    <Modal open onClose={onClose} title="Payment Proof" maxWidth="lg">
      <div className="space-y-4">
        <div className="rounded-lg border border-gray-100 bg-gray-50 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-gray-800">{fmt(payment.amount)}</p>
              {payment.driver && (
                <p className="text-xs text-gray-500">{payment.driver.name}</p>
              )}
            </div>
            <Badge color={STATUS_BADGE[payment.status].color}>
              {STATUS_BADGE[payment.status].label}
            </Badge>
          </div>
          {payment.driver_note && (
            <p className="mt-2 text-xs italic text-gray-500">"{payment.driver_note}"</p>
          )}
        </div>

        {proofUrl ? (
          <ProofPreview proofUrl={proofUrl} proofType={payment.proof_file_type} />
        ) : (
          <EmptyState
            emoji="📎"
            title="No proof file"
            description="This payment submission does not include an uploaded proof file."
          />
        )}

        <Button className="w-full" variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  )
}

// ─── Review Modal ─────────────────────────────────────────────────────────────

function ReviewModal({
  payment,
  mode,
  onClose,
  onDone,
}: {
  payment: DriverPayment
  mode: 'confirm' | 'reject'
  onClose: () => void
  onDone: () => void
}) {
  // Default thank-you message shown in the note field when approving a
  // payment. Uses the driver's name so it feels personal. If there's already
  // an admin_note on the record (edit-mode), keep that instead.
  const driverName = payment.driver?.name?.trim() || 'driver'
  const defaultConfirmNote =
    `Thank you for your payment, ${driverName}! It has been received and confirmed.`

  const initialNote =
    payment.admin_note && payment.admin_note.trim().length > 0
      ? payment.admin_note
      : (mode === 'confirm' ? defaultConfirmNote : '')

  const [note,   setNote]   = useState(initialNote)
  const [saving, setSaving] = useState(false)
  const proofUrl = getProofUrl(payment)

  async function handleSave() {
    if (mode === 'reject' && note.trim().length < 5) {
      toast.error('Please provide a reason (at least 5 characters).')
      return
    }
    setSaving(true)
    try {
      if (mode === 'confirm') {
        await adminApi.confirmPayment(payment.id, note.trim() || undefined)
        toast.success('Payment confirmed.')
      } else {
        await adminApi.rejectPayment(payment.id, note.trim())
        toast.success('Payment rejected.')
      }
      onDone()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const isConfirm = mode === 'confirm'

  return (
    <Modal open onClose={onClose} title={isConfirm ? 'Confirm Payment' : 'Reject Payment'} maxWidth="sm">
      <div className="space-y-4">
        {/* Payment info */}
        <div className="rounded-lg bg-gray-50 border border-gray-100 p-3 space-y-1">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-gray-800">{fmt(payment.amount)}</p>
            {payment.driver && (
              <span className="text-xs text-gray-500">{payment.driver.name}</span>
            )}
          </div>
          {payment.driver_note && (
            <p className="text-xs text-gray-500 italic">"{payment.driver_note}"</p>
          )}
          {proofUrl && (
            <a
              href={proofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-water-500 hover:underline"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
              Open proof of payment
            </a>
          )}
        </div>

        {proofUrl && <ProofPreview proofUrl={proofUrl} proofType={payment.proof_file_type} />}

        {/* Note */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {isConfirm
              ? <span>Note to driver <span className="font-normal text-gray-400">(optional)</span></span>
              : <span>Reason for rejection <span className="font-normal text-red-400">*required</span></span>
            }
          </label>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isConfirm ? 'e.g. Payment received, thank you.' : 'e.g. Proof is unclear, please resubmit.'}
            maxLength={1000}
            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-water-500 placeholder:text-gray-300"
          />
        </div>

        <div className="flex gap-2">
          <Button
            className="flex-1"
            variant={isConfirm ? 'primary' : 'danger'}
            loading={saving}
            onClick={() => void handleSave()}
          >
            {isConfirm ? 'Confirm Payment' : 'Reject Payment'}
          </Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Payment row ──────────────────────────────────────────────────────────────

function PaymentRow({
  payment,
  onViewProof,
  onReview,
  onDelete,
}: {
  payment: DriverPayment
  onViewProof: () => void
  onReview: (mode: 'confirm' | 'reject') => void
  onDelete: () => void
}) {
  const [deleting, setDeleting] = useState(false)
  const sb = STATUS_BADGE[payment.status]
  const proofUrl = getProofUrl(payment)

  async function handleDelete() {
    setDeleting(true)
    try { await onDelete() } finally { setDeleting(false) }
  }

  return (
    <div className={[
      'rounded-xl border p-4 transition-colors',
      payment.status === 'pending' ? 'bg-yellow-50/40 border-yellow-100' : 'bg-white border-gray-100',
    ].join(' ')}>
      {/* Single linear header row */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
          <Badge color={sb.color} className="whitespace-nowrap shrink-0">{sb.label}</Badge>
          {payment.driver && (
            <>
              <span className="text-sm font-medium text-gray-800 truncate">{payment.driver.name}</span>
              <Badge color="orange" className="whitespace-nowrap shrink-0">driver</Badge>
            </>
          )}
        </div>
        <span className="text-xs text-gray-400 shrink-0 whitespace-nowrap ml-2">
          {formatDistanceToNow(new Date(payment.created_at), { addSuffix: true })}
        </span>
      </div>

      {/* Amount + proof */}
      <div className="flex items-center gap-3 mb-2">
        <span className="text-lg font-bold text-gray-900">{fmt(payment.amount)}</span>
        {proofUrl && (
          <button
            type="button"
            onClick={onViewProof}
            className="inline-flex items-center gap-1 text-xs text-water-500 hover:underline whitespace-nowrap"
          >
            <svg className="h-3.5 w-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
            </svg>
            {payment.proof_file_type === 'pdf' ? 'View PDF' : 'View proof'}
          </button>
        )}
      </div>

      {payment.driver_note && (
        <p className="text-sm text-gray-500 italic mb-2">"{payment.driver_note}"</p>
      )}

      {payment.admin_note && (
        <div className="mb-2 rounded-lg bg-water-50 border border-water-100 p-2">
          <p className="text-xs font-semibold text-water-600 mb-0.5">Admin note</p>
          <p className="text-xs text-gray-600">{payment.admin_note}</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2 mt-3 flex-wrap">
        {payment.status === 'pending' && (
          <>
            <Button size="sm" onClick={() => onReview('confirm')}>Confirm</Button>
            <Button size="sm" variant="danger" onClick={() => onReview('reject')}>Reject</Button>
          </>
        )}
        {payment.status !== 'pending' && (
          <Button size="sm" variant="secondary" onClick={() => onReview('confirm')}>
            Edit Note
          </Button>
        )}
        <Button size="sm" variant="danger" loading={deleting} onClick={() => void handleDelete()}>
          Delete
        </Button>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminPaymentsPage(): React.JSX.Element {
  const [data,         setData]         = useState<PaginatedResponse<DriverPayment> | null>(null)
  const [loading,      setLoading]      = useState(true)
  const [statusFilter, setStatusFilter] = useState('')
  const [page,         setPage]         = useState(1)
  const [pendingCount, setPendingCount] = useState(0)
  const [reviewing,    setReviewing]    = useState<{ payment: DriverPayment; mode: 'confirm' | 'reject' } | null>(null)
  const [viewingProof, setViewingProof] = useState<DriverPayment | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [res, countRes] = await Promise.all([
        adminApi.payments({ status: statusFilter || undefined, page }),
        adminApi.paymentsPendingCount(),
      ])
      setData(res)
      setPendingCount(countRes.count)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, page])

  useEffect(() => { void load() }, [load])

  async function handleDelete(id: number) {
    try {
      await adminApi.deletePayment(id)
      toast.success('Record deleted.')
      void load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const items = data?.data ?? []

  return (
    <DashboardLayout title="Payment Submissions">
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <Select
              value={statusFilter}
              options={STATUS_OPTIONS}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
              className="w-40"
            />
            {pendingCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-yellow-700 bg-yellow-50 border border-yellow-200 px-2.5 py-1 rounded-full whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 inline-block" />
                {pendingCount} pending
              </span>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => void load()}>Refresh</Button>
        </div>

        {loading ? (
          <PageLoader />
        ) : items.length === 0 ? (
          <EmptyState
            emoji="💳"
            title="No payment submissions"
            description="When drivers submit payments, they'll appear here for review."
          />
        ) : (
          <Card>
            <div className="space-y-3">
              {items.map((p) => (
                <PaymentRow
                  key={p.id}
                  payment={p}
                  onViewProof={() => setViewingProof(p)}
                  onReview={(mode) => setReviewing({ payment: p, mode })}
                  onDelete={() => handleDelete(p.id)}
                />
              ))}
            </div>
            {data && (
              <div className="mt-4">
                <Pagination
                  currentPage={data.current_page}
                  lastPage={data.last_page}
                  total={data.total}
                  onPrev={() => setPage((p) => p - 1)}
                  onNext={() => setPage((p) => p + 1)}
                />
              </div>
            )}
          </Card>
        )}
      </div>

      {reviewing && (
        <ReviewModal
          payment={reviewing.payment}
          mode={reviewing.mode}
          onClose={() => setReviewing(null)}
          onDone={() => { setReviewing(null); void load() }}
        />
      )}

      {viewingProof && (
        <ProofPreviewModal
          payment={viewingProof}
          onClose={() => setViewingProof(null)}
        />
      )}
    </DashboardLayout>
  )
}
