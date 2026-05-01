import React from 'react'

interface PaginationProps {
  page: number
  limit: number
  total: number
  onPageChange: (page: number) => void
}

const Pagination: React.FC<PaginationProps> = ({ page, limit, total, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const canPrev = page > 1
  const canNext = page < totalPages

  return (
    <div className="flex items-center justify-between gap-3 pt-4">
      <div className="text-sm text-gray-600">
        Страница <span className="font-medium text-gray-900">{page}</span> из{' '}
        <span className="font-medium text-gray-900">{totalPages}</span>
        <span className="hidden sm:inline">
          {' '}
          · Всего: <span className="font-medium text-gray-900">{total}</span>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button className="btn btn-outline" disabled={!canPrev} onClick={() => onPageChange(page - 1)}>
          ← Назад
        </button>
        <button className="btn btn-outline" disabled={!canNext} onClick={() => onPageChange(page + 1)}>
          Вперед →
        </button>
      </div>
    </div>
  )
}

export default Pagination

