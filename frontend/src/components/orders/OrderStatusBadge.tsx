import React from 'react'
import { Badge } from '@/components/ui/Badge'
import type { BadgeColor } from '@/components/ui/Badge'
import type { OrderStatus } from '@/lib/types'

interface OrderStatusBadgeProps {
  status: OrderStatus
}

interface StatusConfig {
  label: string
  color: BadgeColor
}

const STATUS_CONFIG: Record<OrderStatus, StatusConfig> = {
  pending:     { label: 'Pending',     color: 'yellow' },
  accepted:    { label: 'Accepted',    color: 'blue'   },
  preparing:   { label: 'Preparing',   color: 'orange' },
  ready:       { label: 'Ready',       color: 'green'  },
  in_progress: { label: 'In Progress', color: 'orange' },
  delivered:   { label: 'Delivered',   color: 'green'  },
  cancelled:   { label: 'Cancelled',   color: 'red'    },
}

export function OrderStatusBadge({ status }: OrderStatusBadgeProps): React.JSX.Element {
  const { label, color } = STATUS_CONFIG[status] ?? { label: status, color: 'gray' as BadgeColor }
  return <Badge color={color}>{label}</Badge>
}
