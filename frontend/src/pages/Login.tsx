import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login as loginUser } from '../api/auth'
import { useAuth } from '../contexts/AuthContext'
import type { LoginRequest } from '../types'
import toast from 'react-hot-toast'
import { FiLock, FiUser, FiLogIn } from 'react-icons/fi'

const Login: React.FC = () => {
  const navigate = useNavigate()
  const { login } = useAuth()
  const [formData, setFormData] = useState<LoginRequest>({
    login: '',
    password: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.login || !formData.password) {
      setError('Заполните все поля')
      return
    }

    setLoading(true)
    try {
      const response = await loginUser(formData)
      login(response.token, {
        id: response.user.id,
        login: response.user.login,
        role: response.role as 'User' | 'Admin' | 'Technician',
        created_at: '',
        updated_at: '',
      })
      toast.success('Вход выполнен успешно')
      
      if (response.role === 'Admin' || response.role === 'Technician') {
        navigate('/admin/dashboard')
      } else {
        navigate('/dashboard')
      }
    } catch {
      setError('Неверный логин или пароль')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-500 to-blue-700">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
              <FiUser className="w-8 h-8 text-blue-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-800">Авторизация</h2>
            <p className="text-gray-600 mt-2">Войдите в систему</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="form-group">
              <label htmlFor="login" className="form-label">
                Логин (ФИО)
              </label>
              <div className="relative">
                <FiUser className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  id="login"
                  name="login"
                  value={formData.login}
                  onChange={handleChange}
                  placeholder="Введите логин"
                  className="form-input pl-10"
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password" className="form-label">
                Пароль
              </label>
              <div className="relative">
                <FiLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="password"
                  id="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Введите пароль"
                  className="form-input pl-10"
                  autoComplete="current-password"
                />
              </div>
            </div>

            {error && <div className="error-message">{error}</div>}

            <button
              type="submit"
              className="btn btn-primary w-full"
              disabled={loading}
            >
              {loading ? (
                <>
                  <div className="w-5 h-5 loading-spinner" />
                  Вход...
                </>
              ) : (
                <>
                  <FiLogIn size={18} />
                  Войти
                </>
              )}
            </button>
          </form>

          <p className="text-center mt-6 text-gray-600">
            Нет аккаунта?{' '}
            <Link to="/register" className="text-blue-600 hover:text-blue-700 font-medium">
              Зарегистрироваться
            </Link>
          </p>

          <div className="mt-8 pt-6 border-t border-gray-200">
            <p className="text-sm text-gray-500 mb-3 font-medium">Демо доступ:</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Админ:</span>
                <span className="font-mono">Администратор Системы / admin123</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Пользователь:</span>
                <span className="font-mono">Иванов Иван Иванович / user123</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Login