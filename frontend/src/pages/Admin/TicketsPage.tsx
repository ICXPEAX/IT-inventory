import React, { useEffect, useMemo, useState } from 'react'
import { FiFilter, FiTrash2, FiUserPlus } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

import Pagination from '../../components/Pagination'
import {
  assignTicketTechnician,
  claimTicket,
  deleteTicket,
  getAllTickets,
  getMyTechnicianAssignment,
  type TicketStatus,
  updateTicketStatus,
} from '../../api/tickets'
import { getAllUsers } from '../../api/admin'
import { useAuth } from '../../contexts/AuthContext'
import StatusBadge from '../../components/StatusBadge'
import type { Ticket, User } from '../../types'

const statuses: TicketStatus[] = ['Ожидание', 'В работе', 'Выполнено']

const TicketsPage: React.FC = () => {
  const { isAdmin, isTechnician } = useAuth()

  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<Ticket[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [status, setStatus] = useState<TicketStatus | 'all'>('all')
  const [technicians, setTechnicians] = useState<User[]>([])
  const [myAssignment, setMyAssignment] = useState<Ticket | null>(null)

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

  useEffect(() => {
    if (!isAdmin) return
    ;(async () => {
      try {
        const res = await getAllUsers({ role: 'Technician', limit: 500, page: 1 })
        setTechnicians(res.data)
      } catch {
        toast.error('Не удалось загрузить список техников')
      }
    })()
  }, [isAdmin])

  useEffect(() => {
    if (!isTechnician) {
      setMyAssignment(null)
      return
    }
    ;(async () => {
      try {
        const t = await getMyTechnicianAssignment()
        setMyAssignment(t)
      } catch {
        setMyAssignment(null)
      }
    })()
  }, [isTechnician, page, status])

  const onChangeStatus = async (t: Ticket, next: TicketStatus) => {
    const updated = await updateTicketStatus(t.id, next)
    setRows((prev) => prev.map((x) => (x.id === t.id ? { ...x, ...updated } : x)))
    if (next === 'Выполнено' && myAssignment?.id === t.id) {
      setMyAssignment(null)
    }
    toast.success('Статус обновлён')
  }

  const onAssignTechnician = async (t: Ticket, technicianIdStr: string) => {
    const technician_id = technicianIdStr === '' ? null : Number(technicianIdStr)
    try {
      await assignTicketTechnician(t.id, technician_id)
      await load()
      if (isTechnician) {
        const mine = await getMyTechnicianAssignment()
        setMyAssignment(mine)
      }
      toast.success('Закрепление обновлено')
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Ошибка закрепления'
      toast.error(msg)
    }
  }

  const onClaim = async (t: Ticket) => {
    try {
      const updated = await claimTicket(t.id)
      setRows((prev) => prev.map((x) => (x.id === t.id ? { ...x, ...updated } : x)))
      setMyAssignment(updated)
      toast.success('Заявка закреплена за вами')
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { error?: string } } })?.response?.data?.error ?? 'Не удалось взять заявку'
      toast.error(msg)
    }
  }

  const onDelete = async (t: Ticket) => {
    if (!confirm(`Удалить заявку #${t.id}?`)) return
    await deleteTicket(t.id)
    toast.success('Заявка удалена')
    if (myAssignment?.id === t.id) setMyAssignment(null)
    await load()
  }

  const canClaim = (t: Ticket) =>
    isTechnician &&
    !t.assigned_technician_id &&
    t.status !== 'Выполнено' &&
    !myAssignment

  const colCount = isAdmin && isTechnician ? 10 : 9

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-800">Все заявки</h1>
      </div>

      {isTechnician && myAssignment && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          У вас закреплена заявка #{myAssignment.id} ({myAssignment.status}). До её завершения или снятия закрепления
          администратором вы не можете взять другую.
        </div>
      )}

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
                <th className="hidden xl:table-cell">Техник</th>
                {isAdmin && <th className="min-w-[200px]">Закрепить</th>}
                {isTechnician && <th className="w-0">Взять</th>}
                <th className="hidden md:table-cell">Создано</th>
                <th className="w-0 text-right">Действия</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={colCount} className="py-10 text-center text-gray-500">
                    Загрузка…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={colCount} className="py-10 text-center text-gray-500">
                    Нет данных
                  </td>
                </tr>
              ) : (
                rows.map((t) => (
                  <tr key={t.id}>
                    <td className="text-gray-600">{t.id}</td>
                    <td className="font-medium">{t.user?.login ?? `#${t.user_id}`}</td>
                    <td className="hidden lg:table-cell text-gray-600">
                      {t.hardware?.inventory_number ?? `#${t.hardware_id}`}
                    </td>
                    <td className="max-w-[320px] xl:max-w-[420px]">
                      <div className="truncate" title={t.description}>
                        {t.description}
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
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
                    <td className="hidden xl:table-cell text-gray-700">
                      {t.assigned_technician?.login ?? (t.assigned_technician_id ? `#${t.assigned_technician_id}` : '—')}
                    </td>
                    {isAdmin && (
                      <td>
                        <select
                          className="form-select w-full max-w-[220px]"
                          value={t.assigned_technician_id != null ? String(t.assigned_technician_id) : ''}
                          onChange={(e) => onAssignTechnician(t, e.target.value)}
                        >
                          <option value="">Не назначен</option>
                          {technicians.map((tech) => (
                            <option key={tech.id} value={tech.id}>
                              {tech.login}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
                    {isTechnician && (
                      <td>
                        {canClaim(t) ? (
                          <button
                            type="button"
                            className="btn btn-primary text-sm py-1.5 px-3 whitespace-nowrap"
                            title="Взять заявку"
                            onClick={() => onClaim(t)}
                          >
                            <FiUserPlus className="inline mr-1" />
                            Взять
                          </button>
                        ) : (
                          <span className="text-gray-400 text-sm">—</span>
                        )}
                      </td>
                    )}
                    <td className="hidden md:table-cell text-gray-600">
                      {format(new Date(t.created_at), 'dd.MM.yyyy HH:mm', { locale: ru })}
                    </td>
                    <td className="text-right">
                      <button
                        className="btn btn-ghost p-2"
                        title={isAdmin ? 'Удалить (Admin)' : 'Удалить'}
                        onClick={() => onDelete(t)}
                      >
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
