// A small TanStack Table list in the Tandem table look: no outer frame, hairline row dividers, two-line
// cells (the sub-detail stacks under the primary), row hover.
import type { ReactNode } from 'react'
import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'

export interface Column<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
  /** Muted second line under the cell. */
  sub?: (row: T) => ReactNode
  className?: string
}

export function DataTable<T>({ rows, columns, rowKey, empty = 'Nothing here', rowClassName }: {
  rows: T[]
  columns: Column<T>[]
  rowKey: (row: T) => string
  empty?: ReactNode
  rowClassName?: (row: T) => string
}) {
  const defs: ColumnDef<T>[] = columns.map((c) => ({
    id: c.id,
    header: c.header,
    cell: ({ row }) => (
      <div className="flex flex-col gap-px">
        <div>{c.cell(row.original)}</div>
        {c.sub && <div className="truncate text-xs text-fg-subtle">{c.sub(row.original)}</div>}
      </div>
    ),
    meta: { className: c.className },
  }))
  const table = useReactTable({ data: rows, columns: defs, getCoreRowModel: getCoreRowModel(), getRowId: rowKey })

  return (
    <div data-table-frame className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => (
                <th key={h.id} className="border-b border-border px-3 py-2 text-left text-xs font-medium text-fg-subtle">
                  {flexRender(h.column.columnDef.header, h.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((r) => (
            <tr key={r.id} className={`hover:bg-row-hover ${rowClassName?.(r.original) ?? ''}`}>
              {r.getVisibleCells().map((cell) => (
                <td key={cell.id} className={`border-b border-border-subtle px-3 py-2 align-middle ${(cell.column.columnDef.meta as { className?: string } | undefined)?.className ?? ''}`}>
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr><td colSpan={columns.length} className="px-3 py-6 text-center text-sm text-fg-subtle">{empty}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
