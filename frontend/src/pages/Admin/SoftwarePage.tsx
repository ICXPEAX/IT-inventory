import React, { useEffect, useMemo, useState } from 'react'
import { FiPlus, FiSearch, FiTrash2 } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

import Pagination from '../../components/Pagination'
import { useAuth } from '../../contexts/AuthContext'
import { createSoftware, deleteSoftware, getAllSoftware } from '../../api/software'
import type { Software } from '../../types'

type FilterStatus = 'all' | 'active' | 'expired' | 'expiring'

const SoftwarePage: React.FC = () => {
  const { isAdmin } = useAuth()

  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<Software[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<FilterStatus>('all')

  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [version, setVersion] = useState('')
  const [licenseKey, setLicenseKey] = useState('')
  const sanitize = (v: string) => v.replace(/[^0-9A-Za-zА-Яа-я \-]/g, '')
  const [activationDate, setActivationDate] = useState('')
  const [expiryDate, setExpiryDate] = useState('')

  const query = useMemo(
    () => ({
      page,
      limit,
      search: search.trim() || undefined,
      status: status === 'all' ? undefined : status,
    }),
    [page, limit, search, status]
  )

  const load = async () => {
    setLoading(true)
    try {
      const res = await getAllSoftware(query)
      setRows(res.data)
      setTotal(res.meta.total)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search, status])

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return
    const res = await createSoftware({
      name: name.trim(),
      version: version.trim() || undefined,
      license_key: licenseKey.trim() || undefined,
      activation_date: activationDate,
      expiry_date: expiryDate,
    })
    toast.success('Лицензия создана')
    setCreateOpen(false)
    setName('')
    setVersion('')
    setLicenseKey('')
    setActivationDate('')
    setExpiryDate('')
    setRows((prev) => [res, ...prev])
    await load()
  }

  const onDelete = async (sw: Software) => {
    if (!isAdmin) return
    if (!confirm(`Удалить "${sw.name} ${sw.version}"?`)) return
    await deleteSoftware(sw.id)
    toast.success('Удалено')
    await load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-800">Программы</h1>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setCreateOpen((v) => !v)}>
            <FiPlus size={18} />
            Добавить лицензию
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="form-input pl-10"
              placeholder="Поиск по названию…"
              value={search}
              onChange={(e) => {
                setPage(1)
                setSearch(e.target.value)
              }}
            />
          </div>
          <select
            className="form-select max-w-xs"
            value={status}
            onChange={(e) => {
              setPage(1)
              setStatus(e.target.value as FilterStatus)
            }}
          >
            <option value="all">Все</option>
            <option value="active">Активные</option>
            <option value="expiring">Истекают (30 дней)</option>
            <option value="expired">Истекшие</option>
          </select>
        </div>

        {createOpen && isAdmin && (
          <form onSubmit={onCreate} className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="form-label">Название</label>
                <input className="form-input" value={name} onChange={(e) => setName(sanitize(e.target.value))} required />
              </div>
              <div>
                <label className="form-label">Версия</label>
                <input className="form-input" value={version} onChange={(e) => setVersion(sanitize(e.target.value))} />
              </div>
              <div className="md:col-span-2">
                <label className="form-label">Ключ лицензии</label>
                <input className="form-input" value={licenseKey} onChange={(e) => setLicenseKey(sanitize(e.target.value))} />
              </div>
              <div>
                <label className="form-label">Дата активации</label>
                <input className="form-input" type="date" value={activationDate} onChange={(e) => setActivationDate(e.target.value)} required />
              </div>
              <div>
                <label className="form-label">Дата окончания</label>
                <input className="form-input" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} required />
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button type="button" className="btn btn-outline" onClick={() => setCreateOpen(false)}>
                Отмена
              </button>
              <button type="submit" className="btn btn-primary">
                Создать
              </button>
            </div>
          </form>
        )}

        <div className="table-container mt-4">
          <table className="table">
            <thead>
              <tr>
                <th>Название</th>
                <th className="hidden md:table-cell">Ключ</th>
                <th>Активация</th>
                <th>Окончание</th>
                <th className="w-0 text-right">Действия</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">
                    Загрузка…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-500">
                    Нет данных
                  </td>
                </tr>
              ) : (
                rows.map((sw) => (
                  <tr key={sw.id}>
                    <td className="font-medium">
                      {sw.name} {sw.version}
                    </td>
                    <td className="hidden md:table-cell text-gray-600">
                      <span className="inline-block max-w-[240px] truncate" title={sw.license_key}>
                        {sw.license_key || '—'}
                      </span>
                    </td>
                    <td className="text-gray-600">{format(new Date(sw.activation_date), 'dd.MM.yyyy', { locale: ru })}</td>
                    <td className="text-gray-600">{format(new Date(sw.expiry_date), 'dd.MM.yyyy', { locale: ru })}</td>
                    <td className="text-right">
                      {isAdmin ? (
                        <button className="btn btn-ghost p-2" title="Удалить" onClick={() => onDelete(sw)}>
                          <FiTrash2 />
                        </button>
                      ) : (
                        <span className="text-sm text-gray-400">—</span>
                      )}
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

export default SoftwarePage

