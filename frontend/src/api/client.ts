import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import toast from 'react-hot-toast'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api'

const apiClient = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('token')
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error: AxiosError) => Promise.reject(error)
)

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: string; message?: string }>) => {
    const message = error.response?.data?.error || error.response?.data?.message || 'Произошла ошибка'
    
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
      toast.error('Сессия истекла. Пожалуйста, войдите снова.')
    } else if (error.response?.status === 403) {
      toast.error('Доступ запрещен')
    } else if (error.response?.status === 404) {
      toast.error('Ресурс не найден')
    } else if (error.response?.status === 500) {
      toast.error('Внутренняя ошибка сервера')
    } else {
      toast.error(message)
    }
    
    return Promise.reject(error)
  }
)

export default apiClient