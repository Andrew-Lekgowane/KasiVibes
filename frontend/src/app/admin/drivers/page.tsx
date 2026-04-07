'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { ActionsMenu } from '@/components/ui/ActionsMenu'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { PaginatedResponse, User } from '@/lib/types'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

type PendingAction = { userId: number; type: 'approve' | 'reject' } | null

export default function AdminDriversPage(): React.JSX.Element {
  const [data,    setData]    = useState<PaginatedResponse<User> | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [page,    setPage]    = useState<number>(1)
  const [acting,  setActing]  = useState<boolean>(false)
  const [pending, setPending] = useState<PendingAction>(null)

  const fetchDrivers = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const result = await adminApi.pendingDrivers(page)
      setData(result)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { void fetchDrivers() }, [fetchDrivers])

  async function confirmAction(): Promise<void> {
    if (!pending) return
    setActing(true)
    try {
      if (pending.type === 'approve') {
        await adminApi.approveDriver(pending.userId)
        toast.success('Driver approved — they can now log in.')
      } else {
        await adminApi.rejectDriver(pending.userId)
        toast.success('Driver application rejected.')
      }
      setPending(null)
      void fetchDrivers()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActing(false)
    }
  }

  const drivers = data?.data ?? []

  return (
    <DashboardLayout title="Driver Approvals">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {data
              ? `${data.total} pending driver application${data.total !== 1 ? 's' : ''}`
              : 'Loading...'}
          </p>
          <Button variant="secondary" size="sm" onClick={() => void fetchDrivers()}>Refresh</Button>
        </div>

        {loading ? (
          <PageLoader />
        ) : drivers.length === 0 ? (
          <EmptyState emoji="✅" title="No pending approvals" description="All driver applications have been reviewed." />
        ) : (
          <Card padding={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[600px]">
                <thead className="border-b border-gray-100">
                  <tr>
                    {['Driver', 'Contact', 'Vehicle', 'Capacity', 'Applied', 'Actions'].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider last:w-24">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {drivers.map((driver) => (
                    <tr key={driver.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">{driver.name}</p>
                        <p className="text-xs text-gray-400">{driver.email}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{driver.phone}</td>
                      <td className="px-4 py-3">
                        {driver.driver_profile
                          ? <Badge color="gray">{driver.driver_profile.vehicle_plate}</Badge>
                          : <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {driver.driver_profile
                          ? `${driver.driver_profile.vehicle_capacity_liters.toLocaleString()} L`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs">
                        {driver.created_at ? format(new Date(driver.created_at), 'dd MMM yyyy') : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <ActionsMenu
                          title={driver.name}
                          subtitle={driver.email}
                          meta={[
                            { label: 'Phone',    value: driver.phone },
                            { label: 'Vehicle',  value: driver.driver_profile?.vehicle_plate ?? '—' },
                            { label: 'Capacity', value: driver.driver_profile ? `${driver.driver_profile.vehicle_capacity_liters.toLocaleString()} L` : '—' },
                            { label: 'Applied',  value: driver.created_at ? format(new Date(driver.created_at), 'dd MMM yyyy') : '—' },
                          ]}
                          actions={[
                            {
                              label: 'Approve Application',
                              variant: 'primary',
                              loading: acting && pending?.userId === driver.id && pending?.type === 'approve',
                              icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>,
                              onClick: () => setPending({ userId: driver.id, type: 'approve' }),
                            },
                            {
                              label: 'Reject Application',
                              variant: 'danger',
                              loading: acting && pending?.userId === driver.id && pending?.type === 'reject',
                              icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>,
                              onClick: () => setPending({ userId: driver.id, type: 'reject' }),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-4 pb-3">
              <Pagination currentPage={data?.current_page ?? 1} lastPage={data?.last_page ?? 1} total={data?.total} onPrev={() => setPage((p) => p - 1)} onNext={() => setPage((p) => p + 1)} />
            </div>
          </Card>
        )}
      </div>

      <ConfirmModal
        open={pending !== null}
        title={pending?.type === 'approve' ? 'Approve this driver?' : 'Reject this application?'}
        message={pending?.type === 'approve'
          ? 'The driver will be notified and can immediately start accepting orders.'
          : 'The driver application will be rejected. This action cannot be undone.'}
        confirmLabel={pending?.type === 'approve' ? 'Yes, Approve' : 'Yes, Reject'}
        variant={pending?.type === 'approve' ? 'primary' : 'danger'}
        loading={acting}
        onConfirm={() => void confirmAction()}
        onCancel={() => setPending(null)}
      />
    </DashboardLayout>
  )
}
