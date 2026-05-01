import apiClient from './client'
import type { LoginRequest, RegisterRequest, AuthResponse, User } from '../types'

export const login = async (data: LoginRequest): Promise<AuthResponse> => {
  const response = await apiClient.post<AuthResponse>('/login', data)
  return response.data
}

export const register = async (data: RegisterRequest): Promise<{ message: string; user: User }> => {
  const response = await apiClient.post('/register', data)
  return response.data
}