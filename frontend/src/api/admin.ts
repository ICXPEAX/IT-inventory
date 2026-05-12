import apiClient from './client'
import type { User, PaginatedResponse } from '../types'

export interface GetAllUsersParams {
  page?: number
  limit?: number
  search?: string
  role?: User['role']
}

export const getAllUsers = async (
  params: GetAllUsersParams = {}
): Promise<PaginatedResponse<User>> => {
  const response = await apiClient.get<PaginatedResponse<User>>('/users', { params })
  return response.data
}

export const updateUserRole = async (id: number, role: string): Promise<User> => {
  const response = await apiClient.put<User>(`/admin/users/${id}/role`, { role })
  return response.data
}

export const createUser = async (data: { login: string; password: string; role: User['role'] }) => {
  const response = await apiClient.post<{ message: string; user: User }>(`/admin/users`, data)
  return response.data
}

export const updateUser = async (
  id: number,
  data: { login?: string; password?: string; role?: User['role'] }
): Promise<User> => {
  const response = await apiClient.put<User>(`/admin/users/${id}`, data)
  return response.data
}

export const updateUserHardware = async (
  id: number,
  hardware_id: number | null
): Promise<User> => {
  const response = await apiClient.put<User>(`/admin/users/${id}/hardware`, { hardware_id })
  return response.data
}

export const deleteUser = async (id: number): Promise<{ message: string }> => {
  const response = await apiClient.delete(`/admin/users/${id}`)
  return response.data
}