import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getHardwareStats } from '../../api/hardware'
import { getSoftwareStats, getExpiringLicenses } from '../../api/software'
import { getAllTickets } from '../../api/tickets'
import { getAllUsers } from '../../api/admin'
import type { HardwareStats, SoftwareStats, Ticket, Software } from '../../types'
import { FiUsers, FiMonitor, FiPackage, FiFileText, FiAlertTriangle, FiArrowRight } from 'react-icons/fi'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

const AdminDashboard: React.FC = () => {
  const [hardwareStats, setHardwareStats] = useState<HardwareStats | null>(null)
  const [softwareStats, setSoftwareStats] = useState<SoftwareStats | null>(null)
  const [expiringLicenses, setExpiringLicenses] = useState<Software[]>([])
  const [recentTickets, setRecentTickets] = useState<Ticket[]>([])
  const [usersCount, setUsersCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [hwStats, swStats, expiring, ticketsPage, usersPage] = await Promise.all([
          getHardwareStats(),
          getSoftwareStats(),
          getExpiringLicenses(30),
          getAllTickets({ page: 1, limit: 50, status: 'Ожидание' }),
          getAllUsers({ page: 1, limit: 1 }),
        ])
        setHardwareStats(hwStats)
        setSoftwareStats(swStats)
        setExpiringLicenses(expiring.expiring_soon)
        setRecentTickets(ticketsPage.data.slice(0, 5))
        setUsersCount(usersPage.meta.total)
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 loading-spinner" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Панель управления</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/admin/users" className="stat-card">
          <div className="stat-icon bg-blue-100 text-blue-600">
            <FiUsers size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-800">{usersCount}</h3>
            <p className="text-sm text-gray-600">Пользователей</p>
          </div>
        </Link>

        <Link to="/admin/hardware" className="stat-card">
          <div className="stat-icon bg-green-100 text-green-600">
            <FiMonitor size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-800">{hardwareStats?.total || 0}</h3>
            <p className="text-sm text-gray-600">Оборудования</p>
            <p className="text-xs text-gray-500 mt-1">
              Закреплено: {hardwareStats?.assigned || 0}
            </p>
          </div>
        </Link>

        <Link to="/admin/software" className="stat-card">
          <div className="stat-icon bg-purple-100 text-purple-600">
            <FiPackage size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-800">{softwareStats?.total || 0}</h3>
            <p className="text-sm text-gray-600">Лицензий ПО</p>
            <p className="text-xs text-gray-500 mt-1">
              Активных: {softwareStats?.active || 0}
            </p>
          </div>
        </Link>

        <Link to="/admin/tickets" className="stat-card">
          <div className="stat-icon bg-yellow-100 text-yellow-600">
            <FiFileText size={20} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-gray-800">{recentTickets.length}</h3>
            <p className="text-sm text-gray-600">Новых заявок</p>
          </div>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <FiAlertTriangle className="text-yellow-500" />
              Истекающие лицензии
            </h2>
            <Link to="/admin/software" className="btn-link text-sm flex items-center gap-1">
              Все лицензии <FiArrowRight size={14} />
            </Link>
          </div>

          {expiringLicenses.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">Нет лицензий с истекающим сроком</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {expiringLicenses.slice(0, 5).map((license) => (
                <div key={license.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-gray-900">
                        {license.name} {license.version}
                      </p>
                      <p className="text-sm text-gray-500 mt-1">
                        Истекает: {format(new Date(license.expiry_date), 'dd MMMM yyyy', { locale: ru })}
                      </p>
                    </div>
                    <span className="text-xl">⚠️</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <FiFileText className="text-blue-600" />
              Новые заявки
            </h2>
            <Link to="/admin/tickets" className="btn-link text-sm flex items-center gap-1">
              Все заявки <FiArrowRight size={14} />
            </Link>
          </div>

          {recentTickets.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">Нет новых заявок</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {recentTickets.map((ticket) => (
                <div key={ticket.id} className="py-4 first:pt-0 last:pb-0">
                  <p className="font-medium text-gray-900 text-sm mb-1">
                    {ticket.user?.login}
                  </p>
                  <p className="text-gray-700 text-sm mb-2">
                    {ticket.description}
                  </p>
                  <p className="text-xs text-gray-500">
                    {format(new Date(ticket.created_at), 'dd.MM.yyyy HH:mm', { locale: ru })}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default AdminDashboard