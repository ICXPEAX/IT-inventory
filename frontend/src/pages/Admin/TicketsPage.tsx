import React, { useEffect, useMemo, useState } from 'react'
import { FiFilter, FiTrash2 } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

import Pagination from '../../components/Pagination'
import { deleteTicket, getAllTickets, type TicketStatus, updateTicketStatus } from '../../api/tickets'
import { useAuth } from '../../contexts/AuthContext'
import StatusBadge from '../../components/StatusBadge'
import type { Ticket } from '../../types'

const statuses: TicketStatus[] = ['Ожидание', 'В работе', 'Выполнено']

const TicketsPage: React.FC = () => {
  const { isAdmin } = useAuth()

  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<Ticket[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [status, setStatus] = useState<TicketStatus | 'all'>('all')

  const query = useMemo(
    () => ({
      page,
      limit,
      status: status === 'all' ? undefined : status,
    }),
    [page, limit, status]
  )

  const load = async () => {
    setLoading(true)
    try {
      const res = await getAllTickets(query)
      setRows(res.data)
      setTotal(res.meta.total)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, status])

  const onChangeStatus = async (t: Ticket, next: TicketStatus) => {
    const updated = await updateTicketStatus(t.id, next)
    setRows((prev) => prev.map((x) => (x.id === t.id ? { ...x, status: updated.status } : x)))
    toast.success('Статус обновлён')
  }

  const onDelete = async (t: Ticket) => {
    if (!confirm(`Удалить заявку #${t.id}?`)) return
    await deleteTicket(t.id)
    toast.success('Заявка удалена')
    await load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-800">Все заявки</h1>
      </div>

      <div className="card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-gray-700">
            <FiFilter className="text-gray-400" />
            <span className="font-medium">Статус</span>
          </div>
          <select
            className="form-select max-w-xs"
            value={status}
            onChange={(e) => {
              setPage(1)
              setStatus(e.target.value as TicketStatus | 'all')
            }}
          >
            <option value="all">Все</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="table-container mt-4">
          <table className="table">
            <thead>
              <tr>
                <th>#</th>
                <th>Пользователь</th>
                <th className="hidden lg:table-cell">ПК</th>
                <th>Описание</th>
                <th>Статус</th>
                <th className="hidden md:table-cell">Создано</th>
                <th className="w-0 text-right">Действия</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-500">
                    Загрузка…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-gray-500">
                    Нет данных
                  </td>
                </tr>
              ) : (
                rows.map((t) => (
                  <tr key={t.id}>
                    <td className="text-gray-600">{t.id}</td>
                    <td className="font-medium">{t.user?.login ?? `#${t.user_id}`}</td>
                    <td className="hidden lg:table-cell text-gray-600">{t.hardware?.inventory_number ?? `#${t.hardware_id}`}</td>
                    <td className="max-w-[520px]">
                      <div className="truncate" title={t.description}>
                        {t.description}
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={t.status} size="sm" />
                        <select
                          className="form-select max-w-[180px]"
                          value={t.status}
                          onChange={(e) => onChangeStatus(t, e.target.value as TicketStatus)}
                        >
                          {statuses.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="hidden md:table-cell text-gray-600">
                      {format(new Date(t.created_at), 'dd.MM.yyyy HH:mm', { locale: ru })}
                    </td>
                    <td className="text-right">
                      <button className="btn btn-ghost p-2" title={isAdmin ? 'Удалить (Admin)' : 'Удалить'} onClick={() => onDelete(t)}>
                        <FiTrash2 />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>
    </div>
  )
}

export default TicketsPage

