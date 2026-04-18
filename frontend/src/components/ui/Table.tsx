import React from 'react'

// ─── Table ───────────────────────────────────────────────────────────────────

interface TableProps {
  children: React.ReactNode
  minWidth?: string
}

export function Table({ children, minWidth = '600px' }: TableProps): React.JSX.Element {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs" style={{ minWidth }}>
        {children}
      </table>
    </div>
  )
}

// ─── TableHead ───────────────────────────────────────────────────────────────

interface TableHeadProps {
  columns: string[]
}

export function TableHead({ columns }: TableHeadProps): React.JSX.Element {
  return (
    <thead className="border-b border-gray-100">
      <tr>
        {columns.map((h) => (
          <th
            key={h}
            className="text-left px-4 py-2.5 font-semibold text-gray-500 uppercase tracking-wider last:w-24"
          >
            {h}
          </th>
        ))}
      </tr>
    </thead>
  )
}

// ─── TableBody ───────────────────────────────────────────────────────────────

interface TableBodyProps {
  children: React.ReactNode
}

export function TableBody({ children }: TableBodyProps): React.JSX.Element {
  return <tbody className="divide-y divide-gray-50">{children}</tbody>
}

// ─── TableRow ────────────────────────────────────────────────────────────────

interface TableRowProps {
  children: React.ReactNode
}

export function TableRow({ children }: TableRowProps): React.JSX.Element {
  return <tr className="hover:bg-gray-50 transition-colors">{children}</tr>
}

// ─── TableCell ───────────────────────────────────────────────────────────────

interface TableCellProps {
  children: React.ReactNode
  nowrap?: boolean
  className?: string
}

export function TableCell({ children, nowrap, className = '' }: TableCellProps): React.JSX.Element {
  return (
    <td
      className={[
        'px-4 py-2.5 text-gray-600',
        nowrap ? 'whitespace-nowrap' : '',
        className,
      ].join(' ')}
    >
      {children}
    </td>
  )
}

// ─── TableFoot ───────────────────────────────────────────────────────────────

interface TableFootProps {
  children: React.ReactNode
}

export function TableFoot({ children }: TableFootProps): React.JSX.Element {
  return <tfoot>{children}</tfoot>
}
