'use client'

import React from 'react'
import { useParams } from 'next/navigation'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { OrderTrackingView } from '@/components/tracking/OrderTrackingView'

export default function AdminOrderTrackingPage(): React.JSX.Element {
  const params = useParams()
  const orderId = Number(params?.id)

  return (
    <DashboardLayout title="Track Driver">
      <OrderTrackingView
        orderId={orderId}
        backHref={`/admin/orders?order=${orderId}`}
        backLabel="Order Details"
      />
    </DashboardLayout>
  )
}
