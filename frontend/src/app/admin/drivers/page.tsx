'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { ActionsMenu } from '@/components/ui/ActionsMenu'
import {
  Table,
  TableBody,
  TableCell,
  TableCheckbox,
  TableHead,
  TablePaginationFooter,
  TableRow,
  TableToolbar,
} from '@/components/ui/Table'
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
  const [search, setSearch] = useState<string>('')
  const [selectedDriverIds, setSelectedDriverIds] = useState<number[]>([])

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
  useEffect(() => { setSelectedDriverIds([]) }, [page, search])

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
  const filteredDrivers = search.trim()
    ? drivers.filter((driver) => {
      const profile = driver.driver_profile
      const needle = search.trim().toLowerCase()
      return [
        driver.name,
        driver.email,
        driver.phone,
        profile?.vehicle_plate,
        profile?.vehicle_capacity_liters ? String(profile.vehicle_capacity_liters) : '',
      ].some((value) => value?.toLowerCase().includes(needle))
    })
    : drivers
  const visibleDriverIds = filteredDrivers.map((driver) => driver.id)
  const selectedDriverCount = selectedDriverIds.length
  const allVisibleSelected = visibleDriverIds.length > 0 && visibleDriverIds.every((id) => selectedDriverIds.includes(id))
  const someVisibleSelected = !allVisibleSelected && visibleDriverIds.some((id) => selectedDriverIds.includes(id))

  function toggleVisibleDrivers(checked: boolean) {
    setSelectedDriverIds((current) => {
      const withoutVisible = current.filter((id) => !visibleDriverIds.includes(id))
      return checked ? [...withoutVisible, ...visibleDriverIds] : withoutVisible
    })
  }

  function toggleDriverSelection(driverId: number, checked: boolean) {
    setSelectedDriverIds((current) => (
      checked
        ? Array.from(new Set([...current, driverId]))
        : current.filter((id) => id !== driverId)
    ))
  }

  async function rejectSelectedDrivers(): Promise<void> {
    const selected = filteredDrivers.filter((driver) => selectedDriverIds.includes(driver.id))
    if (selected.length === 0) {
      toast.error('Select at least one driver.')
      return
    }

    setActing(true)
    try {
      await Promise.all(selected.map((driver) => adminApi.rejectDriver(driver.id)))
      toast.success(`${selected.length} driver application${selected.length === 1 ? '' : 's'} rejected.`)
      setSelectedDriverIds([])
      void fetchDrivers()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActing(false)
    }
  }

  return (
    <DashboardLayout title="Driver Approvals">
      <div className="space-y-4">
        {loading ? (
          <PageLoader />
        ) : drivers.length === 0 ? (
          <EmptyState emoji="✅" title="No pending approvals" description="All driver applications have been reviewed." />
        ) : (
          <Table
            minWidth="600px"
            toolbar={
              <TableToolbar
                searchValue={search}
                searchPlaceholder="Search driver, email or plate..."
                onSearchChange={setSearch}
                primaryActions={[
                  {
                    label: 'Delete Selected',
                    variant: 'danger',
                    icon: 'trash',
                    count: selectedDriverCount,
                    disabled: selectedDriverCount === 0 || acting,
                    onClick: () => void rejectSelectedDrivers(),
                  },
                ]}
                secondaryActions={[
                  {
                    label: 'View',
                    icon: 'grid',
                    onClick: () => toast.success(`${filteredDrivers.length} driver application${filteredDrivers.length === 1 ? '' : 's'} visible.`),
                  },
                ]}
              />
            }
            footer={
              <TablePaginationFooter
                currentPage={data?.current_page ?? 1}
                lastPage={data?.last_page ?? 1}
                total={data?.total}
                perPage={data?.per_page}
                onPrev={() => setPage((p) => p - 1)}
                onNext={() => setPage((p) => p + 1)}
              />
            }
          >
            <TableHead
              columns={[
                {
                  key: 'select',
                  label: (
                    <TableCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      label="Select visible drivers"
                      onChange={toggleVisibleDrivers}
                    />
                  ),
                  className: 'w-12 px-3',
                },
                'Driver',
                'Contact',
                'Vehicle',
                'Capacity',
                'Applied',
                'Actions',
              ]}
            />
            <TableBody>
              {filteredDrivers.map((driver) => (
                <TableRow key={driver.id} selected={selectedDriverIds.includes(driver.id)}>
                  <TableCell className="w-12 px-3">
                    <TableCheckbox
                      checked={selectedDriverIds.includes(driver.id)}
                      label={`Select ${driver.name}`}
                      onChange={(checked) => toggleDriverSelection(driver.id, checked)}
                    />
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-gray-800">{driver.name}</p>
                    <p className="text-xs text-gray-400">{driver.email}</p>
                  </TableCell>
                  <TableCell className="text-gray-500">{driver.phone}</TableCell>
                  <TableCell>
                    {driver.driver_profile
                      ? <Badge color="gray">{driver.driver_profile.vehicle_plate}</Badge>
                      : <span className="text-gray-300">—</span>}
                  </TableCell>
                  <TableCell className="text-gray-600">
                    {driver.driver_profile
                      ? `${driver.driver_profile.vehicle_capacity_liters.toLocaleString()} L`
                      : '—'}
                  </TableCell>
                  <TableCell className="text-xs text-gray-400">
                    {driver.created_at ? format(new Date(driver.created_at), 'dd MMM yyyy') : '—'}
                  </TableCell>
                  <TableCell>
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
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
