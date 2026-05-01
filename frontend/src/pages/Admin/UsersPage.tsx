import React, { useEffect, useMemo, useState } from 'react'
import { FiEdit2, FiMonitor, FiSearch, FiTrash2, FiUserPlus } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

import { useAuth } from '../../contexts/AuthContext'
import Pagination from '../../components/Pagination'
import { createUser, deleteUser, getAllUsers, updateUser, updateUserHardware, updateUserRole } from '../../api/admin'
import { getAllHardware } from '../../api/hardware'
import type { Hardware, User } from '../../types'

const roleLabels: Record<User['role'], string> = {
  User: 'Пользователь',
  Technician: 'Техник',
  Admin: 'Админ',
}

const UsersPage: React.FC = () => {
  const { isAdmin } = useAuth()

  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<User[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [search, setSearch] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [newLogin, setNewLogin] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState<User['role']>('User')

  const [hardwareOptions, setHardwareOptions] = useState<Hardware[]>([])

  const [editOpen, setEditOpen] = useState(false)
  const [editUserId, setEditUserId] = useState<number | null>(null)
  const [editLogin, setEditLogin] = useState('')
  const sanitize = (v: string) => v.replace(/[^0-9A-Za-zА-Яа-я \-]/g, '')
  const [editRole, setEditRole] = useState<User['role']>('User')
  const [editHardwareId, setEditHardwareId] = useState<string>('') // '' means unassign

  const query = useMemo(() => ({ page, limit, search: search.trim() || undefined }), [page, limit, search])

  const load = async () => {
    setLoading(true)
    try {
      const res = await getAllUsers(query)
      setRows(res.data)
      setTotal(res.meta.total)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, search])

  useEffect(() => {
    const loadHardware = async () => {
      try {
        const res = await getAllHardware(1, 500)
        setHardwareOptions(res.data)
      } catch {
        setHardwareOptions([])
      }
    }
    loadHardware()
  }, [])

  const openEdit = (u: User) => {
    setEditUserId(u.id)
    setEditLogin(u.login ?? '')
    setEditRole(u.role)
    setEditHardwareId(u.assigned_hardware?.id ? String(u.assigned_hardware.id) : '')
    setEditOpen(true)
  }

  const onSaveEdit = async () => {
    if (!isAdmin) return
    if (!editUserId) return
    const hardware_id = editHardwareId.trim() ? Number(editHardwareId.trim()) : null
    const updated = await updateUser(editUserId, { login: editLogin.trim(), role: editRole })
    const updatedWithHardware = await updateUserHardware(editUserId, hardware_id)
    setRows((prev) =>
      prev.map((x) => (x.id === editUserId ? { ...x, ...updated, assigned_hardware: updatedWithHardware.assigned_hardware ?? null } : x))
    )
    toast.success('Пользователь обновлён')
    setEditOpen(false)
    setEditUserId(null)
  }

  const onChangeRole = async (u: User, role: User['role']) => {
    if (!isAdmin) return
    const updated = await updateUserRole(u.id, role)
    setRows((prev) => prev.map((x) => (x.id === u.id ? updated : x)))
    toast.success('Роль обновлена')
  }

  const onDelete = async (u: User) => {
    if (!isAdmin) return
    if (!confirm(`Удалить пользователя "${u.login}"?`)) return
    await deleteUser(u.id)
    toast.success('Пользователь удалён')
    await load()
  }

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return
    const payload = { login: newLogin.trim(), password: newPassword, role: newRole }
    const res = await createUser(payload)
    toast.success(res.message || 'Пользователь создан')
    setCreateOpen(false)
    setNewLogin('')
    setNewPassword('')
    setNewRole('User')
    await load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-800">Пользователи</h1>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setCreateOpen((v) => !v)}>
            <FiUserPlus size={18} />
            Добавить
          </button>
        )}
      </div>

      <div className="card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="form-input pl-10"
              placeholder="Поиск по логину…"
              value={search}
              onChange={(e) => {
                setPage(1)
                setSearch(e.target.value)
              }}
            />
          </div>
        </div>

        {createOpen && isAdmin && (
          <form onSubmit={onCreate} className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="form-label">Логин</label>
                <input className="form-input" value={newLogin} onChange={(e) => setNewLogin(sanitize(e.target.value))} required />
              </div>
              <div>
                <label className="form-label">Пароль</label>
                <input
                  className="form-input"
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label">Роль</label>
                <select className="form-select" value={newRole} onChange={(e) => setNewRole(e.target.value as User['role'])}>
                  <option value="User">Пользователь</option>
                  <option value="Technician">Техник</option>
                  <option value="Admin">Админ</option>
                </select>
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
                <th>Логин</th>
                <th>Роль</th>
                <th className="hidden lg:table-cell">ПК</th>
                <th className="hidden md:table-cell">Создан</th>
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
                    Ничего не найдено
                  </td>
                </tr>
              ) : (
                rows.map((u) => (
                  <tr key={u.id}>
                    <td className="font-medium">{u.login}</td>
                    <td>
                      {isAdmin ? (
                        <select
                          className="form-select max-w-[220px]"
                          value={u.role}
                          onChange={(e) => onChangeRole(u, e.target.value as User['role'])}
                        >
                          <option value="User">{roleLabels.User}</option>
                          <option value="Technician">{roleLabels.Technician}</option>
                          <option value="Admin">{roleLabels.Admin}</option>
                        </select>
                      ) : (
                        <span className="text-sm text-gray-700">{roleLabels[u.role]}</span>
                      )}
                    </td>
                    <td className="hidden lg:table-cell text-gray-700">
                      {u.assigned_hardware ? (
                        <span className="inline-flex items-center gap-2">
                          <FiMonitor className="text-gray-400" />
                          <span className="font-medium">{u.assigned_hardware.inventory_number}</span>
                        </span>
                      ) : (
                        <span className="text-sm text-gray-500">—</span>
                      )}
                    </td>
                    <td className="hidden md:table-cell text-gray-600">
                      {format(new Date(u.created_at), 'dd.MM.yyyy', { locale: ru })}
                    </td>
                    <td className="text-right">
                      {isAdmin ? (
                        <div className="inline-flex items-center gap-1">
                          <button className="btn btn-ghost p-2" title="Редактировать" onClick={() => openEdit(u)}>
                            <FiEdit2 />
                          </button>
                          <button className="btn btn-ghost p-2" title="Удалить" onClick={() => onDelete(u)}>
                            <FiTrash2 />
                          </button>
                        </div>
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

      {editOpen && (
        <div className="modal-overlay" onClick={() => setEditOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="text-lg font-semibold">Редактирование пользователя</h2>
              <button className="modal-close" onClick={() => setEditOpen(false)}>
                ×
              </button>
            </div>
            <div className="modal-body space-y-4">
              <div>
                <label className="form-label">ФИО</label>
                <input className="form-input" value={editLogin} onChange={(e) => setEditLogin(sanitize(e.target.value))} />
              </div>
              <div>
                <label className="form-label">Роль</label>
                <select className="form-select" value={editRole} onChange={(e) => setEditRole(e.target.value as User['role'])}>
                  <option value="User">Пользователь</option>
                  <option value="Technician">Техник</option>
                  <option value="Admin">Админ</option>
                </select>
              </div>
              <div>
                <label className="form-label">Закреплённый ПК</label>
                <select className="form-select" value={editHardwareId} onChange={(e) => setEditHardwareId(e.target.value)}>
                  <option value="">Не закреплять</option>
                  {hardwareOptions.map((hw) => (
                    <option key={hw.id} value={hw.id}>
                      {hw.inventory_number}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">Можно выбрать любой ПК. Если он уже закреплён за другим пользователем — будет ошибка.</p>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button className="btn btn-outline" onClick={() => setEditOpen(false)}>
                  Отмена
                </button>
                <button className="btn btn-primary" onClick={onSaveEdit} disabled={!editUserId}>
                  Сохранить
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default UsersPage

