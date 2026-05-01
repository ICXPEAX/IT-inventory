import React, { useEffect, useMemo, useState } from 'react'
import { FiEdit2, FiMonitor, FiPackage, FiPlus, FiTrash2, FiUser, FiCalendar } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

import Pagination from '../../components/Pagination'
import { useAuth } from '../../contexts/AuthContext'
import { assignSoftwareToHardware, createHardware, deleteHardware, getAllHardware, removeSoftwareFromHardware, updateHardware } from '../../api/hardware'
import { getAllUsers } from '../../api/admin'
import { getAllSoftware } from '../../api/software'
import type { Hardware, Software, User } from '../../types'

function parseCharacteristics(raw: string): Record<string, string> {
  if (!raw?.trim()) return {}
  try {
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).map(([k, v]) => [k, v == null ? '' : String(v)])
      )
    }
  } catch {
    // not JSON
  }
  return { Текст: raw }
}

function licenseStatus(expiryISO: string): { label: string; className: string } {
  const expiry = new Date(expiryISO)
  const now = new Date()
  if (expiry < now) return { label: 'Истекла', className: 'bg-red-100 text-red-800' }
  const in30 = new Date(now)
  in30.setDate(in30.getDate() + 30)
  if (expiry < in30) return { label: 'Истекает', className: 'bg-yellow-100 text-yellow-800' }
  return { label: 'Активна', className: 'bg-green-100 text-green-800' }
}

type ModalState =
  | { open: false }
  | { open: true; hardware: Hardware; form: { inventory_number: string; service_life: string; characteristics: string; user_id: string } }

type NewSpecs = {
  cpu: string
  ram: string
  storage: string
  gpu: string
  os: string
  monitor: string
}

function buildCharacteristics(specs: NewSpecs): string {
  const obj: Record<string, string> = {}
  ;(Object.entries(specs) as Array<[keyof NewSpecs, string]>).forEach(([k, v]) => {
    const val = v.trim()
    if (val) obj[k] = val
  })
  return JSON.stringify(obj)
}

const HardwarePage: React.FC = () => {
  const { isAdmin } = useAuth()

  const [loading, setLoading] = useState(true)
  const [rows, setRows] = useState<Hardware[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [limit] = useState(12)

  const [users, setUsers] = useState<User[]>([])
  const [createOpen, setCreateOpen] = useState(false)
  const [newInv, setNewInv] = useState('')
  const [newServiceLife, setNewServiceLife] = useState('')
  const [newSpecs, setNewSpecs] = useState<NewSpecs>({
    cpu: '',
    ram: '',
    storage: '',
    gpu: '',
    os: '',
    monitor: '',
  })
  const [newUserId, setNewUserId] = useState<string>('')
  const [availableSoftware, setAvailableSoftware] = useState<Software[]>([])
  const [selectedSoftwareIds, setSelectedSoftwareIds] = useState<number[]>([])
  const [editSelectedSoftwareIds, setEditSelectedSoftwareIds] = useState<number[]>([])

  const [modal, setModal] = useState<ModalState>({ open: false })
  const sanitize = (v: string) => v.replace(/[^0-9A-Za-zА-Яа-я \-]/g, '')

  const query = useMemo(() => ({ page, limit }), [page, limit])

  const load = async (): Promise<Hardware[]> => {
    setLoading(true)
    try {
      const res = await getAllHardware(query.page, query.limit)
      setRows(res.data)
      setTotal(res.meta.total)
      return res.data
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page])

  useEffect(() => {
    const loadUsers = async () => {
      try {
        const res = await getAllUsers({ page: 1, limit: 200 })
        setUsers(res.data)
      } catch {
        // ignore (will just hide dropdown options)
      }
    }
    loadUsers()
  }, [])

  useEffect(() => {
    const loadAvailableSoftware = async () => {
      try {
        const res = await getAllSoftware({ page: 1, limit: 500 })
        const unassigned = res.data.filter((sw) => !sw.hardware || sw.hardware.length === 0)
        setAvailableSoftware(unassigned)
      } catch {
        setAvailableSoftware([])
      }
    }
    loadAvailableSoftware()
  }, [])

  const openEdit = (hw: Hardware) => {
    setEditSelectedSoftwareIds([])
    setModal({
      open: true,
      hardware: hw,
      form: {
        inventory_number: hw.inventory_number ?? '',
        service_life: hw.service_life ?? '',
        characteristics: hw.characteristics ?? '',
        user_id: hw.user_id == null ? '' : String(hw.user_id),
      },
    })
  }

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return
    const user_id = newUserId.trim() ? Number(newUserId.trim()) : null
    const characteristics = buildCharacteristics(newSpecs)
    const res = await createHardware({
      inventory_number: newInv.trim(),
      service_life: newServiceLife.trim(),
      characteristics,
      user_id,
    })

    if (selectedSoftwareIds.length > 0) {
      const ids = [...selectedSoftwareIds]
      setSelectedSoftwareIds([])
      await Promise.all(
        ids.map(async (swId) => {
          await assignSoftwareToHardware(res.id, swId)
        })
      )
    }

    toast.success('Оборудование создано')
    setCreateOpen(false)
    setNewInv('')
    setNewServiceLife('')
    setNewSpecs({ cpu: '', ram: '', storage: '', gpu: '', os: '', monitor: '' })
    setNewUserId('')
    setRows((prev) => [res, ...prev])
    await load()
  }

  const onSaveEdit = async () => {
    if (!isAdmin || !modal.open) return
    const user_id = modal.form.user_id.trim() ? Number(modal.form.user_id.trim()) : null
    const updated = await updateHardware(modal.hardware.id, {
      inventory_number: modal.form.inventory_number.trim(),
      service_life: modal.form.service_life.trim(),
      characteristics: modal.form.characteristics.trim(),
      user_id,
    })
    toast.success('Оборудование обновлено')
    setModal({ open: false })
    setRows((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)))
    await load()
  }

  const onDelete = async (hw: Hardware) => {
    if (!isAdmin) return
    if (!confirm(`Удалить оборудование "${hw.inventory_number}"?`)) return
    await deleteHardware(hw.id)
    toast.success('Оборудование удалено')
    await load()
  }

  const reloadAvailableSoftware = async () => {
    try {
      const res = await getAllSoftware({ page: 1, limit: 500 })
      const unassigned = res.data.filter((sw) => !sw.hardware || sw.hardware.length === 0)
      setAvailableSoftware(unassigned)
    } catch {
      setAvailableSoftware([])
    }
  }

  const onAddLicensesToHardware = async () => {
    if (!isAdmin || !modal.open) return
    const ids = [...editSelectedSoftwareIds]
    if (ids.length === 0) return
    setEditSelectedSoftwareIds([])
    await Promise.all(ids.map((swId) => assignSoftwareToHardware(modal.hardware.id, swId)))
    toast.success('Лицензии привязаны')
    await reloadAvailableSoftware()
    const newRows = await load()
    const fresh = newRows.find((r) => r.id === modal.hardware.id)
    if (fresh) openEdit(fresh)
  }

  const onRemoveLicenseFromHardware = async (swId: number) => {
    if (!isAdmin || !modal.open) return
    await removeSoftwareFromHardware(modal.hardware.id, swId)
    toast.success('Лицензия отвязана')
    await reloadAvailableSoftware()
    const newRows = await load()
    const fresh = newRows.find((r) => r.id === modal.hardware.id)
    if (fresh) openEdit(fresh)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-800">Оборудование</h1>
        {isAdmin && (
          <button className="btn btn-primary" onClick={() => setCreateOpen((v) => !v)}>
            <FiPlus size={18} />
            Добавить ПК
          </button>
        )}
      </div>

      <div className="card">
        {createOpen && isAdmin && (
          <form onSubmit={onCreate} className="p-4 bg-gray-50 rounded-lg border border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="form-label">Инвентарный номер</label>
                <input className="form-input" value={newInv} onChange={(e) => setNewInv(sanitize(e.target.value))} required />
              </div>
              <div>
                <label className="form-label">Срок службы</label>
                <input className="form-input" value={newServiceLife} onChange={(e) => setNewServiceLife(sanitize(e.target.value))} />
              </div>
              <div className="md:col-span-2">
                <label className="form-label">Характеристики</label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="form-label">CPU</label>
                    <input className="form-input" value={newSpecs.cpu} onChange={(e) => setNewSpecs((s) => ({ ...s, cpu: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="form-label">RAM</label>
                    <input className="form-input" value={newSpecs.ram} onChange={(e) => setNewSpecs((s) => ({ ...s, ram: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="form-label">Storage</label>
                    <input className="form-input" value={newSpecs.storage} onChange={(e) => setNewSpecs((s) => ({ ...s, storage: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="form-label">GPU</label>
                    <input className="form-input" value={newSpecs.gpu} onChange={(e) => setNewSpecs((s) => ({ ...s, gpu: e.target.value }))} />
                  </div>
                  <div>
                    <label className="form-label">OS</label>
                    <input className="form-input" value={newSpecs.os} onChange={(e) => setNewSpecs((s) => ({ ...s, os: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="form-label">Monitor</label>
                    <input className="form-input" value={newSpecs.monitor} onChange={(e) => setNewSpecs((s) => ({ ...s, monitor: e.target.value }))} />
                  </div>
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="form-label">Закрепить за пользователем</label>
                <select className="form-select" value={newUserId} onChange={(e) => setNewUserId(e.target.value)}>
                  <option value="">Не закреплять</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.login} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="form-label">Привязать свободные лицензии (ПО)</label>
                {availableSoftware.length === 0 ? (
                  <p className="text-sm text-gray-500">Нет свободных лицензий</p>
                ) : (
                  <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 bg-white p-3 space-y-2">
                    {availableSoftware.map((sw) => {
                      const checked = selectedSoftwareIds.includes(sw.id)
                      return (
                        <label key={sw.id} className="flex items-start gap-2 text-sm text-gray-700">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...selectedSoftwareIds, sw.id]
                                : selectedSoftwareIds.filter((id) => id !== sw.id)
                              setSelectedSoftwareIds(next)
                            }}
                          />
                          <span>
                            <span className="font-medium">{sw.name}</span>
                            {sw.version ? <span className="text-gray-500"> — {sw.version}</span> : null}
                          </span>
                        </label>
                      )
                    })}
                  </div>
                )}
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

        <div className="mt-4">
          {loading ? (
            <div className="py-16 text-center text-gray-500">Загрузка…</div>
          ) : rows.length === 0 ? (
            <div className="py-16 text-center text-gray-500">Нет компьютеров</div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              {rows.map((hw) => {
                const specs = parseCharacteristics(hw.characteristics ?? '')
                const licenses: Software[] = hw.software ?? []
                return (
                  <article
                    key={hw.id}
                    className="rounded-xl border border-gray-200 bg-white p-5 shadow-card flex flex-col gap-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="shrink-0 w-11 h-11 rounded-lg bg-primary-50 flex items-center justify-center">
                        <FiMonitor className="w-5 h-5 text-primary-600" aria-hidden />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-lg font-semibold text-gray-900 truncate">{hw.inventory_number}</h2>
                        <p className="text-xs text-gray-500">ID {hw.id}</p>
                      </div>
                      {isAdmin && (
                        <div className="shrink-0 flex items-center gap-0.5">
                          <button type="button" className="btn btn-ghost p-2" title="Редактировать" onClick={() => openEdit(hw)}>
                            <FiEdit2 />
                          </button>
                          <button type="button" className="btn btn-ghost p-2 text-red-600 hover:bg-red-50" title="Удалить" onClick={() => onDelete(hw)}>
                            <FiTrash2 />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-gray-600">
                      <span className="inline-flex items-center gap-1.5">
                        <FiUser className="text-gray-400 shrink-0" size={16} aria-hidden />
                        <span className="text-gray-500">Пользователь:</span>
                        <span className="font-medium text-gray-800">{hw.user?.login ?? 'не закреплён'}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <FiCalendar className="text-gray-400 shrink-0" size={16} aria-hidden />
                        <span className="text-gray-500">Срок службы:</span>
                        <span className="font-medium text-gray-800">{hw.service_life?.trim() ? hw.service_life : '—'}</span>
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-semibold text-gray-800 mb-2">Характеристики</h3>
                      {Object.keys(specs).length === 0 ? (
                        <p className="text-sm text-gray-500">Не указаны</p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {Object.entries(specs).map(([key, value]) => (
                            <div key={key} className="rounded-lg bg-gray-50 px-3 py-2">
                              <p className="text-[11px] uppercase tracking-wide text-gray-500 mb-0.5">{key}</p>
                              <p className="text-sm font-medium text-gray-900 break-words">{value || '—'}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="border-t border-gray-100 pt-3">
                      <h3 className="text-sm font-semibold text-gray-800 mb-2 flex items-center gap-2">
                        <FiPackage className="text-primary-600 shrink-0" size={16} aria-hidden />
                        Лицензии и ПО
                        {licenses.length > 0 && (
                          <span className="text-xs font-normal text-gray-500">({licenses.length})</span>
                        )}
                      </h3>
                      {licenses.length === 0 ? (
                        <p className="text-sm text-gray-500">Нет привязанного ПО</p>
                      ) : (
                        <ul className="space-y-2">
                          {licenses.map((sw) => {
                            const st = licenseStatus(sw.expiry_date)
                            return (
                              <li
                                key={sw.id}
                                className="rounded-lg border border-gray-100 bg-gray-50/80 px-3 py-2.5 text-sm"
                              >
                                <div className="flex flex-wrap items-baseline justify-between gap-2 gap-y-1">
                                  <span className="font-medium text-gray-900">{sw.name}</span>
                                  <span className={`status-badge shrink-0 ${st.className}`}>{st.label}</span>
                                </div>
                                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-600">
                                  {sw.version ? <span>Версия: {sw.version}</span> : null}
                                  <span>
                                    Действует до:{' '}
                                    {format(new Date(sw.expiry_date), 'dd.MM.yyyy', { locale: ru })}
                                  </span>
                                  <span>
                                    Активация:{' '}
                                    {format(new Date(sw.activation_date), 'dd.MM.yyyy', { locale: ru })}
                                  </span>
                                </div>
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>

        <Pagination page={page} limit={limit} total={total} onPageChange={setPage} />
      </div>

      {modal.open && (
        <div className="modal-overlay" onClick={() => setModal({ open: false })}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="text-lg font-semibold">Редактирование ПК</h2>
              <button className="modal-close" onClick={() => setModal({ open: false })}>
                ×
              </button>
            </div>
            <div className="modal-body space-y-4">
              <div>
                <label className="form-label">Инвентарный номер</label>
                <input
                  className="form-input"
                  value={modal.form.inventory_number}
                  onChange={(e) =>
                    setModal((s) =>
                      s.open ? { ...s, form: { ...s.form, inventory_number: sanitize(e.target.value) } } : s
                    )
                  }
                />
              </div>
              <div>
                <label className="form-label">Срок службы</label>
                <input
                  className="form-input"
                  value={modal.form.service_life}
                  onChange={(e) => setModal((s) => (s.open ? { ...s, form: { ...s.form, service_life: sanitize(e.target.value) } } : s))}
                />
              </div>
              <div>
                <label className="form-label">Характеристики</label>
                <textarea
                  className="form-textarea"
                  rows={5}
                  value={modal.form.characteristics}
                  onChange={(e) => setModal((s) => (s.open ? { ...s, form: { ...s.form, characteristics: e.target.value } } : s))}
                />
              </div>
              <div>
                <label className="form-label">Пользователь</label>
                <select
                  className="form-select"
                  value={modal.form.user_id}
                  onChange={(e) => setModal((s) => (s.open ? { ...s, form: { ...s.form, user_id: e.target.value } } : s))}
                >
                  <option value="">Не закреплять</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.login} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 space-y-3">
                <h3 className="text-sm font-semibold text-gray-800">Лицензии и ПО</h3>

                <div>
                  <p className="text-xs font-medium text-gray-600 mb-2">Привязано к этому ПК</p>
                  {modal.hardware.software && modal.hardware.software.length > 0 ? (
                    <ul className="space-y-2">
                      {modal.hardware.software.map((sw) => (
                        <li key={sw.id} className="flex items-center justify-between gap-3 rounded-lg bg-white border border-gray-200 px-3 py-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-900 truncate">{sw.name}{sw.version ? ` — ${sw.version}` : ''}</p>
                            <p className="text-xs text-gray-500 truncate">{sw.license_key ? `Ключ: ${sw.license_key}` : 'Ключ: —'}</p>
                          </div>
                          <button type="button" className="btn btn-outline px-3 py-1.5" onClick={() => onRemoveLicenseFromHardware(sw.id)}>
                            Отвязать
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-gray-500">Нет привязанного ПО</p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-medium text-gray-600 mb-2">Свободные лицензии (можно привязать)</p>
                  {availableSoftware.length === 0 ? (
                    <p className="text-sm text-gray-500">Нет свободных лицензий</p>
                  ) : (
                    <>
                      <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 bg-white p-3 space-y-2">
                        {availableSoftware.map((sw) => {
                          const checked = editSelectedSoftwareIds.includes(sw.id)
                          return (
                            <label key={sw.id} className="flex items-start gap-2 text-sm text-gray-700">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  const next = e.target.checked
                                    ? [...editSelectedSoftwareIds, sw.id]
                                    : editSelectedSoftwareIds.filter((id) => id !== sw.id)
                                  setEditSelectedSoftwareIds(next)
                                }}
                              />
                              <span>
                                <span className="font-medium">{sw.name}</span>
                                {sw.version ? <span className="text-gray-500"> — {sw.version}</span> : null}
                              </span>
                            </label>
                          )
                        })}
                      </div>
                      <div className="pt-3 flex items-center justify-end">
                        <button type="button" className="btn btn-primary" onClick={onAddLicensesToHardware} disabled={editSelectedSoftwareIds.length === 0}>
                          Привязать выбранные
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button className="btn btn-outline" onClick={() => setModal({ open: false })}>
                  Отмена
                </button>
                <button className="btn btn-primary" onClick={onSaveEdit}>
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

export default HardwarePage

