import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMyTickets } from '../api/tickets'
import { getMyHardware } from '../api/hardware'
import type { Ticket, Hardware } from '../types'
import StatusBadge from '../components/StatusBadge'
import { FiPlus, FiFileText, FiMonitor, FiClock, FiCheckCircle, FiLoader, FiAlertCircle } from 'react-icons/fi'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

const Dashboard: React.FC = () => {
  const [recentTickets, setRecentTickets] = useState<Ticket[]>([])
  const [myHardware, setMyHardware] = useState<Hardware | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tickets, hardware] = await Promise.all([
          getMyTickets(),
          getMyHardware().catch(() => null),
        ])
        setRecentTickets(tickets.slice(0, 5))
        setMyHardware(hardware)
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  const stats = {
    total: recentTickets.length,
    pending: recentTickets.filter(t => t.status === 'Ожидание').length,
    inProgress: recentTickets.filter(t => t.status === 'В работе').length,
    completed: recentTickets.filter(t => t.status === 'Выполнено').length,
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
        <h1 className="text-2xl font-bold text-gray-800">Главная</h1>
        <Link to="/create-ticket" className="btn btn-primary">
          <FiPlus size={18} />
          Создать заявку
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="stat-icon bg-gray-100 text-gray-600">
            <FiFileText size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-800">{stats.total}</h3>
            <p className="text-sm text-gray-600">Всего заявок</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-yellow-100 text-yellow-600">
            <FiClock size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-800">{stats.pending}</h3>
            <p className="text-sm text-gray-600">В ожидании</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-blue-100 text-blue-600">
            <FiLoader size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-800">{stats.inProgress}</h3>
            <p className="text-sm text-gray-600">В работе</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon bg-green-100 text-green-600">
            <FiCheckCircle size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-800">{stats.completed}</h3>
            <p className="text-sm text-gray-600">Выполнено</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <FiFileText className="text-blue-600" />
              Последние заявки
            </h2>
            <Link to="/my-tickets" className="btn-link text-sm">
              Все заявки →
            </Link>
          </div>

          {recentTickets.length === 0 ? (
            <div className="empty-state">
              <FiAlertCircle className="empty-icon" />
              <p className="text-gray-500 mb-4">У вас пока нет заявок</p>
              <Link to="/create-ticket" className="btn btn-primary">
                Создать первую заявку
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {recentTickets.map((ticket) => (
                <div key={ticket.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {ticket.description}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {format(new Date(ticket.created_at), 'dd MMMM yyyy, HH:mm', { locale: ru })}
                      </p>
                    </div>
                    <StatusBadge status={ticket.status} size="sm" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <FiMonitor className="text-blue-600" />
              Мой компьютер
            </h2>
          </div>

          {myHardware ? (
            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-600 mb-1">Инвентарный номер</p>
                <p className="font-medium text-gray-900">{myHardware.inventory_number}</p>
              </div>
              
              <div>
                <p className="text-sm text-gray-600 mb-1">Характеристики</p>
                <pre className="text-sm bg-gray-50 p-3 rounded-lg overflow-x-auto">
                  {(() => {
                    try {
                      return JSON.stringify(JSON.parse(myHardware.characteristics), null, 2)
                    } catch {
                      return myHardware.characteristics
                    }
                  })()}
                </pre>
              </div>
              
              <div>
                <p className="text-sm text-gray-600 mb-1">Срок службы</p>
                <p className="font-medium text-gray-900">{myHardware.service_life}</p>
              </div>

              {myHardware.software && myHardware.software.length > 0 && (
                <div>
                  <p className="text-sm text-gray-600 mb-2">Установленное ПО</p>
                  <div className="flex flex-wrap gap-2">
                    {myHardware.software.slice(0, 5).map((sw) => (
                      <span
                        key={sw.id}
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800"
                      >
                        {sw.name}
                      </span>
                    ))}
                    {myHardware.software.length > 5 && (
                      <span className="text-xs text-gray-500">
                        +{myHardware.software.length - 5} еще
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="empty-state">
              <FiMonitor className="empty-icon" />
              <p className="text-gray-500">За вами не закреплен компьютер</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default Dashboard