import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { createTicket } from '../api/tickets'
import { getAllHardware } from '../api/hardware'
import type { Hardware } from '../types'
import type { CreateTicketRequest } from '../types'
import toast from 'react-hot-toast'
import { FiSave, FiX } from 'react-icons/fi'

const CreateTicket: React.FC = () => {
  const navigate = useNavigate()
  const [hardware, setHardware] = useState<Hardware[]>([])
  const [formData, setFormData] = useState<CreateTicketRequest>({
    hardware_id: 0,
    description: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [loadingHardware, setLoadingHardware] = useState(true)

  useEffect(() => {
    const fetchHardware = async () => {
      try {
        const response = await getAllHardware(1, 100)
        setHardware(response.data)
      } catch (error) {
        console.error('Failed to fetch hardware:', error)
        toast.error('Не удалось загрузить список оборудования')
      } finally {
        setLoadingHardware(false)
      }
    }

    fetchHardware()
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ 
      ...prev, 
      [name]: name === 'hardware_id' ? parseInt(value) : value 
    }))
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {}

    if (!formData.hardware_id) {
      newErrors.hardware_id = 'Выберите оборудование'
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Опишите проблему'
    } else if (formData.description.length < 10) {
      newErrors.description = 'Описание должно быть не менее 10 символов'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!validate()) {
      return
    }

    setLoading(true)
    try {
      await createTicket(formData)
      toast.success('Заявка успешно создана')
      navigate('/my-tickets')
    } catch (error) {
      console.error('Failed to create ticket:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Создание заявки</h1>
        <p className="text-gray-600 mt-2">Заполните форму для создания новой заявки</p>
      </div>

      <div className="card">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="form-group">
            <label htmlFor="hardware_id" className="form-label">
              Выберите оборудование *
            </label>
            <select
              id="hardware_id"
              name="hardware_id"
              value={formData.hardware_id}
              onChange={handleChange}
              disabled={loadingHardware}
              className="form-select"
            >
              <option value={0}>-- Выберите компьютер --</option>
              {hardware.map((hw) => (
                <option key={hw.id} value={hw.id}>
                  {hw.inventory_number}
                </option>
              ))}
            </select>
            {errors.hardware_id && <p className="form-error">{errors.hardware_id}</p>}
          </div>

          <div className="form-group">
            <label htmlFor="description" className="form-label">
              Описание проблемы *
            </label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Подробно опишите проблему"
              rows={6}
              className="form-textarea"
            />
            <p className="text-xs text-gray-500 mt-1">
              Минимум 10 символов
            </p>
            {errors.description && <p className="form-error">{errors.description}</p>}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => navigate('/my-tickets')}
            >
              <FiX size={18} />
              Отмена
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 loading-spinner" />
                  Создание...
                </>
              ) : (
                <>
                  <FiSave size={18} />
                  Создать заявку
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default CreateTicket