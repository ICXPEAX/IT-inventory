import React, { useState, useEffect } from 'react'
import { getMyHardware } from '../api/hardware'
import type { Hardware } from '../types'
import { FiMonitor, FiPackage, FiCalendar, FiHash } from 'react-icons/fi'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'

const MyHardware: React.FC = () => {
  const [hardware, setHardware] = useState<Hardware | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchHardware = async () => {
      try {
        const data = await getMyHardware()
        setHardware(data)
      } catch (error) {
        console.error('Failed to fetch hardware:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchHardware()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 loading-spinner" />
      </div>
    )
  }

  if (!hardware) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-800">Мой компьютер</h1>
        <div className="card empty-state">
          <FiMonitor className="empty-icon" />
          <h3 className="text-lg font-medium text-gray-800 mb-2">
            За вами не закреплен компьютер
          </h3>
          <p className="text-gray-500">
            Обратитесь к администратору для закрепления оборудования
          </p>
        </div>
      </div>
    )
  }

  let characteristics: Record<string, string> = {}
  try {
    characteristics = JSON.parse(hardware.characteristics)
  } catch {
    characteristics = { raw: hardware.characteristics }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Мой компьютер</h1>

      <div className="space-y-6">
        <div className="card">
          <div className="flex items-start gap-4 mb-6">
            <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center">
              <FiMonitor className="w-7 h-7 text-blue-600" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-800">
                {hardware.inventory_number}
              </h2>
              <p className="text-sm text-gray-500">ID: {hardware.id}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="flex items-start gap-3">
              <FiCalendar className="w-5 h-5 text-gray-400 mt-0.5" />
              <div>
                <p className="text-sm text-gray-600">Срок службы</p>
                <p className="font-medium text-gray-900">{hardware.service_life}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FiHash className="w-5 h-5 text-gray-400 mt-0.5" />
              <div>
                <p className="text-sm text-gray-600">Инвентарный номер</p>
                <p className="font-medium text-gray-900">{hardware.inventory_number}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">
            Характеристики
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.entries(characteristics).map(([key, value]) => (
              <div key={key} className="p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 uppercase mb-1">{key}</p>
                <p className="font-medium text-gray-900">{value}</p>
              </div>
            ))}
          </div>
        </div>

        {hardware.software && hardware.software.length > 0 && (
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <FiPackage className="text-blue-600" />
              Установленное ПО
            </h3>
            <div className="table-container">
              <table className="table">
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Версия</th>
                    <th>Активация</th>
                    <th>Срок действия</th>
                    <th>Статус</th>
                  </tr>
                </thead>
                <tbody>
                  {hardware.software.map((sw) => {
                    const expiryDate = new Date(sw.expiry_date)
                    const now = new Date()
                    const isExpired = expiryDate < now
                    const isExpiring = !isExpired && expiryDate < new Date(now.setDate(now.getDate() + 30))
                    
                    return (
                      <tr key={sw.id}>
                        <td className="font-medium">{sw.name}</td>
                        <td className="text-gray-600">{sw.version || '—'}</td>
                        <td className="text-gray-600">
                          {format(new Date(sw.activation_date), 'dd.MM.yyyy', { locale: ru })}
                        </td>
                        <td className="text-gray-600">
                          {format(expiryDate, 'dd.MM.yyyy', { locale: ru })}
                        </td>
                        <td>
                          <span className={`status-badge ${
                            isExpired 
                              ? 'bg-red-100 text-red-800' 
                              : isExpiring 
                                ? 'bg-yellow-100 text-yellow-800' 
                                : 'bg-green-100 text-green-800'
                          }`}>
                            {isExpired ? 'Истекла' : isExpiring ? 'Истекает' : 'Активна'}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default MyHardware