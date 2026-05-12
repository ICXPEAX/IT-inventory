import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { getMyTickets, deleteTicket } from '../api/tickets'
import type { Ticket } from '../types'
import StatusBadge from '../components/StatusBadge'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { FiPlus, FiTrash2, FiEye, FiAlertCircle } from 'react-icons/fi'
import toast from 'react-hot-toast'

const MyTickets: React.FC = () => {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null)

  useEffect(() => {
    fetchTickets()
  }, [])

  const fetchTickets = async () => {
    try {
      const data = await getMyTickets()
      setTickets(data)
    } catch (error) {
      console.error('Failed to fetch tickets:', error)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (ticket: Ticket) => {
    if (ticket.status !== 'Ожидание') {
      toast.error('Можно удалить только заявку в статусе "Ожидание"')
      return
    }

    if (!window.confirm('Вы уверены, что хотите удалить эту заявку?')) {
      return
    }

    setDeletingId(ticket.id)
    try {
      await deleteTicket(ticket.id)
      toast.success('Заявка удалена')
      fetchTickets()
    } catch (error) {
      console.error('Failed to delete ticket:', error)
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 loading-spinner" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-800">Мои заявки</h1>
        <Link to="/create-ticket" className="btn btn-primary">
          <FiPlus size={18} />
          Создать заявку
        </Link>
      </div>

      {tickets.length === 0 ? (
        <div className="card empty-state">
          <FiAlertCircle className="empty-icon" />
          <p className="text-gray-500 mb-4">У вас пока нет заявок</p>
          <Link to="/create-ticket" className="btn btn-primary">Создать заявку</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {tickets.map((ticket) => (
            <div key={ticket.id} className="card">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
                <div>
                  <h3 className="text-lg font-semibold text-gray-800">
                    Заявка #{ticket.id}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {format(new Date(ticket.created_at), 'dd MMMM yyyy, HH:mm', { locale: ru })}
                  </p>
                </div>
                <StatusBadge status={ticket.status} />
              </div>

              <div className="space-y-3 mb-4">
                <p className="text-gray-700">{ticket.description}</p>
                {ticket.hardware && (
                  <div className="inline-flex items-center px-3 py-1.5 bg-gray-100 rounded-lg text-sm">
                    <span className="text-gray-600 mr-2">Оборудование:</span>
                    <span className="font-medium">{ticket.hardware.inventory_number}</span>
                  </div>
                )}
                {ticket.assigned_technician && (
                  <div className="inline-flex items-center px-3 py-1.5 bg-blue-50 rounded-lg text-sm text-blue-900">
                    <span className="text-blue-700 mr-2">Техник:</span>
                    <span className="font-medium">{ticket.assigned_technician.login}</span>
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4 border-t border-gray-200">
                <button
                  className="btn btn-outline"
                  onClick={() => setSelectedTicket(ticket)}
                >
                  <FiEye size={16} />
                  Подробнее
                </button>
                {ticket.status === 'Ожидание' && (
                  <button
                    className="btn btn-danger"
                    onClick={() => handleDelete(ticket)}
                    disabled={deletingId === ticket.id}
                  >
                    {deletingId === ticket.id ? (
                      <>
                        <div className="w-4 h-4 loading-spinner" />
                        Удаление...
                      </>
                    ) : (
                      <>
                        <FiTrash2 size={16} />
                        Удалить
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedTicket && (
        <div className="modal-overlay" onClick={() => setSelectedTicket(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="text-xl font-semibold">Заявка #{selectedTicket.id}</h2>
              <button className="modal-close" onClick={() => setSelectedTicket(null)}>×</button>
            </div>
            <div className="modal-body space-y-4">
              <div>
                <p className="text-sm text-gray-600 mb-1">Статус</p>
                <StatusBadge status={selectedTicket.status} />
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Дата создания</p>
                <p className="text-gray-900">
                  {format(new Date(selectedTicket.created_at), 'dd MMMM yyyy, HH:mm', { locale: ru })}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Описание</p>
                <p className="text-gray-900">{selectedTicket.description}</p>
              </div>
              {selectedTicket.hardware && (
                <>
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Оборудование</p>
                    <p className="text-gray-900">{selectedTicket.hardware.inventory_number}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 mb-1">Характеристики</p>
                    <pre className="text-sm bg-gray-50 p-3 rounded-lg overflow-x-auto">
                      {selectedTicket.hardware.characteristics}
                    </pre>
                  </div>
                </>
              )}
              {selectedTicket.assigned_technician && (
                <div>
                  <p className="text-sm text-gray-600 mb-1">Закреплённый техник</p>
                  <p className="text-gray-900">{selectedTicket.assigned_technician.login}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default MyTickets