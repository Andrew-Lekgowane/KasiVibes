import React, { useEffect, useRef } from 'react'

// ─── Table ───────────────────────────────────────────────────────────────────

interface TableProps {
  children: React.ReactNode
  minWidth?: string
  toolbar?: React.ReactNode
  footer?: React.ReactNode
  className?: string
}

export function Table({
  children,
  minWidth = '720px',
  toolbar,
  footer,
  className = '',
}: TableProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      {toolbar}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100/80 shadow-card">
        <div className="overflow-x-auto p-1.5 pb-0">
          <table
            className={[
              'w-full border-separate border-spacing-0 overflow-hidden rounded-xl bg-white text-sm',
              className,
            ].join(' ')}
            style={{ minWidth }}
          >
            {children}
          </table>
        </div>
        {footer && (
          <div className="border-t border-slate-200 px-4 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── TableToolbar ────────────────────────────────────────────────────────────

type TableActionVariant = 'primary' | 'secondary' | 'danger'
type TableActionIcon = 'trash' | 'checkout' | 'grid' | 'export' | 'import' | 'plus' | 'refresh'

export interface TableToolbarAction {
  label: string
  variant?: TableActionVariant
  icon?: TableActionIcon | React.ReactNode
  count?: number
  split?: boolean
  disabled?: boolean
  onClick?: () => void
}

interface TableToolbarProps {
  searchValue?: string
  searchPlaceholder?: string
  onSearchChange?: (value: string) => void
  primaryActions?: TableToolbarAction[]
  secondaryActions?: TableToolbarAction[]
  filters?: React.ReactNode
  className?: string
}

export function TableToolbar({
  searchValue,
  searchPlaceholder = 'Search asset tag, serial number...',
  onSearchChange,
  primaryActions = [],
  secondaryActions = [],
  filters,
  className = '',
}: TableToolbarProps): React.JSX.Element {
  return (
    <div
      className={[
        'flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between',
        className,
      ].join(' ')}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {onSearchChange && (
          <label className="relative w-full sm:w-72">
            <span className="sr-only">{searchPlaceholder}</span>
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchValue ?? ''}
              placeholder={searchPlaceholder}
              onChange={(event) => onSearchChange(event.target.value)}
              className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-700 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-water-400 focus:ring-2 focus:ring-water-100"
            />
          </label>
        )}
        {filters}
        {primaryActions.length > 0 && (
          <div className="flex min-w-0 flex-wrap gap-2">
            {primaryActions.map((action) => (
              <TableToolbarButton key={action.label} action={action} />
            ))}
          </div>
        )}
      </div>

      {secondaryActions.length > 0 && (
        <div className="flex min-w-0 flex-wrap gap-2 lg:justify-end">
          {secondaryActions.map((action) => (
            <TableToolbarButton key={action.label} action={action} />
          ))}
        </div>
      )}
    </div>
  )
}

function TableToolbarButton({ action }: { action: TableToolbarAction }): React.JSX.Element {
  const variant = action.variant ?? 'secondary'

  const variantClasses: Record<TableActionVariant, string> = {
    primary:   'border-water-700 bg-water-700 text-white shadow-sm hover:bg-water-800',
    secondary: 'border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50',
    danger:    'border-red-600 bg-red-600 text-white shadow-sm hover:bg-red-700',
  }

  return (
    <button
      type="button"
      disabled={action.disabled}
      onClick={action.onClick}
      className={[
        'inline-flex h-11 max-w-full items-center justify-center gap-2 rounded-lg border px-3 text-sm font-semibold transition',
        'focus:outline-none focus:ring-2 focus:ring-water-200 focus:ring-offset-1',
        'disabled:cursor-not-allowed disabled:opacity-50',
        variantClasses[variant],
      ].join(' ')}
    >
      {renderToolbarIcon(action.icon)}
      <span className="truncate">{action.label}</span>
      {typeof action.count === 'number' && (
        <span
          className={[
            'grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-xs font-bold',
            variant === 'secondary' ? 'bg-slate-100 text-slate-600' : 'bg-white/20 text-white',
          ].join(' ')}
        >
          {action.count}
        </span>
      )}
      {action.split && (
        <span className="ml-1 border-l border-current/20 pl-2">
          <ChevronDownIcon className="h-4 w-4" />
        </span>
      )}
    </button>
  )
}

function renderToolbarIcon(icon?: TableActionIcon | React.ReactNode): React.ReactNode {
  if (!icon) return null
  if (typeof icon !== 'string') return icon

  const className = 'h-4 w-4 shrink-0'

  switch (icon) {
    case 'trash':
      return <TrashIcon className={className} />
    case 'checkout':
      return <CheckoutIcon className={className} />
    case 'grid':
      return <GridIcon className={className} />
    case 'export':
      return <ExportIcon className={className} />
    case 'import':
      return <ImportIcon className={className} />
    case 'plus':
      return <PlusIcon className={className} />
    case 'refresh':
      return <RefreshIcon className={className} />
    default:
      return null
  }
}

// ─── TableHead ───────────────────────────────────────────────────────────────

type TableAlign = 'left' | 'center' | 'right'
type TableColumn = string | {
  key: string
  label: React.ReactNode
  align?: TableAlign
  className?: string
}

interface TableHeadProps {
  columns: TableColumn[]
}

const alignClasses: Record<TableAlign, string> = {
  left:   'text-left',
  center: 'text-center',
  right:  'text-right',
}

export function TableHead({ columns }: TableHeadProps): React.JSX.Element {
  return (
    <thead className="bg-slate-200/80">
      <tr>
        {columns.map((column) => {
          const key = typeof column === 'string' ? column : column.key
          const label = typeof column === 'string' ? column : column.label
          const align = typeof column === 'string' ? 'left' : (column.align ?? 'left')
          const className = typeof column === 'string' ? '' : (column.className ?? '')

          return (
            <th
              key={key}
              className={[
                'whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-600 first:rounded-tl-xl last:rounded-tr-xl',
                alignClasses[align],
                className,
              ].join(' ')}
            >
              {label}
            </th>
          )
        })}
      </tr>
    </thead>
  )
}

// ─── TableBody ───────────────────────────────────────────────────────────────

interface TableBodyProps {
  children: React.ReactNode
}

export function TableBody({ children }: TableBodyProps): React.JSX.Element {
  return <tbody className="divide-y divide-slate-100 bg-white">{children}</tbody>
}

// ─── TableRow ────────────────────────────────────────────────────────────────

interface TableRowProps {
  children: React.ReactNode
  selected?: boolean
  className?: string
}

export function TableRow({ children, selected = false, className = '' }: TableRowProps): React.JSX.Element {
  return (
    <tr className={[
      'transition-colors hover:bg-slate-50',
      selected ? 'bg-slate-200/70' : '',
      className,
    ].join(' ')}>
      {children}
    </tr>
  )
}

// ─── TableCell ───────────────────────────────────────────────────────────────

interface TableCellProps {
  children: React.ReactNode
  nowrap?: boolean
  align?: TableAlign
  colSpan?: number
  className?: string
}

export function TableCell({ children, nowrap, align = 'left', colSpan, className = '' }: TableCellProps): React.JSX.Element {
  return (
    <td
      colSpan={colSpan}
      className={[
        'px-4 py-3 align-middle text-gray-700',
        nowrap ? 'whitespace-nowrap' : '',
        alignClasses[align],
        className,
      ].join(' ')}
    >
      {children}
    </td>
  )
}

// ─── TableCheckbox ───────────────────────────────────────────────────────────

interface TableCheckboxProps {
  checked?: boolean
  indeterminate?: boolean
  disabled?: boolean
  label?: string
  onChange?: (checked: boolean) => void
}

export function TableCheckbox({
  checked = false,
  indeterminate = false,
  disabled = false,
  label = 'Select row',
  onChange,
}: TableCheckboxProps): React.JSX.Element {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = indeterminate
    }
  }, [indeterminate])

  return (
    <label className={[
      'inline-flex h-5 w-5 items-center justify-center',
      disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
    ].join(' ')}>
      <span className="sr-only">{label}</span>
      <input
        ref={inputRef}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange?.(event.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={[
          'grid h-5 w-5 place-items-center rounded-md border transition',
          checked || indeterminate
            ? 'border-water-700 bg-water-700 text-white shadow-sm'
            : 'border-slate-200 bg-white text-transparent shadow-sm',
        ].join(' ')}
      >
        {indeterminate ? (
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M5 10h10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        ) : (
          <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M5 10.5l3 3L15 6.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </label>
  )
}

// ─── TablePaginationFooter ──────────────────────────────────────────────────

interface TablePaginationFooterProps {
  currentPage: number
  lastPage: number
  total?: number
  perPage?: number
  from?: number | null
  to?: number | null
  itemLabel?: string
  onPrev: () => void
  onNext: () => void
}

export function TablePaginationFooter({
  currentPage,
  lastPage,
  total = 0,
  perPage = 8,
  from,
  to,
  itemLabel = 'results',
  onPrev,
  onNext,
}: TablePaginationFooterProps): React.JSX.Element {
  const computedFrom = from ?? (total === 0 ? 0 : ((currentPage - 1) * perPage) + 1)
  const computedTo = to ?? Math.min(total, currentPage * perPage)

  return (
    <div className="flex flex-col gap-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2">
        <span>Viewing</span>
        <span className="inline-flex h-10 items-center gap-3 rounded-lg bg-white px-3 font-medium text-slate-700 shadow-sm ring-1 ring-slate-100">
          {computedFrom}-{computedTo}
          <ChevronDownIcon className="h-4 w-4 text-slate-400" />
        </span>
        <span>of {total} {itemLabel}</span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={onPrev}
          className="inline-flex h-9 items-center gap-1 rounded-lg bg-white px-3 font-medium text-slate-500 shadow-sm ring-1 ring-slate-100 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ChevronLeftIcon className="h-4 w-4" />
          Previous
        </button>
        <button
          type="button"
          disabled={currentPage >= lastPage}
          onClick={onNext}
          className="inline-flex h-9 items-center gap-1 rounded-lg bg-white px-3 font-medium text-slate-500 shadow-sm ring-1 ring-slate-100 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
          <ChevronRightIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

// ─── TableFoot ───────────────────────────────────────────────────────────────

interface TableFootProps {
  children: React.ReactNode
}

export function TableFoot({ children }: TableFootProps): React.JSX.Element {
  return <tfoot className="border-t border-slate-200 bg-slate-50">{children}</tfoot>
}

// ─── Icons ───────────────────────────────────────────────────────────────────

interface IconProps {
  className?: string
}

function SearchIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 110-15 7.5 7.5 0 010 15z" />
    </svg>
  )
}

function TrashIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.86 12.14A2 2 0 0116.14 21H7.86a2 2 0 01-2-1.86L5 7m5 4v6m4-6v6M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3M4 7h16" />
    </svg>
  )
}

function CheckoutIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5l7 7-7 7M22 12H9m4-7H5a3 3 0 00-3 3v8a3 3 0 003 3h8" />
    </svg>
  )
}

function GridIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h6v6h-6v-6z" />
    </svg>
  )
}

function ExportIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v12m0 0l4-4m-4 4l-4-4M5 19h14" />
    </svg>
  )
}

function ImportIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 21V9m0 0l4 4m-4-4l-4 4M5 5h14" />
    </svg>
  )
}

function PlusIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14m-7-7h14" />
    </svg>
  )
}

function RefreshIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h5M20 20v-5h-5M5 13a7 7 0 0012 4.9M19 11A7 7 0 007 6.1" />
    </svg>
  )
}

function ChevronDownIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 9l6 6 6-6" />
    </svg>
  )
}

function ChevronLeftIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
    </svg>
  )
}

function ChevronRightIcon({ className }: IconProps): React.JSX.Element {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
    </svg>
  )
}
