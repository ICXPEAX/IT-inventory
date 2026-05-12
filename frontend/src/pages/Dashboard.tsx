import React, { useEffect, useState } from 'react'
import { getMyHardware } from '../api/hardware'
import { getHardwareStats } from '../api/hardware'
import { getSoftwareStats } from '../api/software'
import type { Hardware, HardwareStats, SoftwareStats } from '../types'
import { useAuth } from '../contexts/AuthContext'
import { FiMonitor, FiPackage, FiAlertCircle } from 'react-icons/fi'

const Dashboard: React.FC = () => {
  const { isStaff } = useAuth()
  const [myHardware, setMyHardware] = useState<Hardware | null>(null)
  const [hardwareStats, setHardwareStats] = useState<HardwareStats | null>(null)
  const [softwareStats, setSoftwareStats] = useState<SoftwareStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [hardware, hwStats, swStats] = await Promise.all([
          getMyHardware().catch(() => null),
          isStaff ? getHardwareStats().catch(() => null) : Promise.resolve(null),
          isStaff ? getSoftwareStats().catch(() => null) : Promise.resolve(null),
        ])
        setMyHardware(hardware)
        setHardwareStats(hwStats)
        setSoftwareStats(swStats)
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [isStaff])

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
      </div>

      {isStaff && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="stat-card">
            <div className="stat-icon bg-blue-100 text-blue-600">
              <FiMonitor size={20} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-800">{hardwareStats?.total ?? '—'}</h3>
              <p className="text-sm text-gray-600">Всего ПК</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon bg-green-100 text-green-600">
              <FiMonitor size={20} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-800">{hardwareStats?.assigned ?? '—'}</h3>
              <p className="text-sm text-gray-600">Закреплено</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon bg-gray-100 text-gray-600">
              <FiMonitor size={20} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-800">{hardwareStats?.unassigned ?? '—'}</h3>
              <p className="text-sm text-gray-600">Свободно</p>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon bg-purple-100 text-purple-600">
              <FiPackage size={20} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-800">{softwareStats?.total ?? '—'}</h3>
              <p className="text-sm text-gray-600">Лицензий</p>
            </div>
          </div>
        </div>
      )}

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
                  {myHardware.software.slice(0, 8).map((sw) => (
                    <span
                      key={sw.id}
                      className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800"
                    >
                      {sw.name}
                    </span>
                  ))}
                  {myHardware.software.length > 8 && (
                    <span className="text-xs text-gray-500">
                      +{myHardware.software.length - 8} еще
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="empty-state">
            <FiAlertCircle className="empty-icon" />
            <p className="text-gray-500">За вами не закреплен компьютер</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default Dashboard