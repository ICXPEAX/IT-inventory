import apiClient from './client'
import type { Software, PaginatedResponse, SoftwareStats } from '../types'

export interface GetAllSoftwareParams {
  page?: number
  limit?: number
  status?: 'active' | 'expired' | 'expiring'
  search?: string
}

export const getAllSoftware = async (
  params: GetAllSoftwareParams = {}
): Promise<PaginatedResponse<Software>> => {
  const response = await apiClient.get<PaginatedResponse<Software>>('/software', { params })
  return response.data
}

export const getSoftwareStats = async (): Promise<SoftwareStats> => {
  const response = await apiClient.get<SoftwareStats>('/software/stats')
  return response.data
}

export const getExpiringLicenses = async (days = 30): Promise<{ expiring_soon: Software[]; count: number }> => {
  const response = await apiClient.get('/software/expiring', { params: { days } })
  return response.data
}

export interface UpsertSoftwareRequest {
  name: string
  version?: string
  license_key?: string
  activation_date: string
  expiry_date: string
}

export const createSoftware = async (data: UpsertSoftwareRequest): Promise<Software> => {
  const response = await apiClient.post<Software>('/admin/software', data)
  return response.data
}

export const updateSoftware = async (id: number, data: Partial<UpsertSoftwareRequest>): Promise<Software> => {
  const response = await apiClient.put<Software>(`/admin/software/${id}`, data)
  return response.data
}

export const deleteSoftware = async (id: number): Promise<{ message: string }> => {
  const response = await apiClient.delete(`/admin/software/${id}`)
  return response.data
}

export interface BulkCreateSoftwareItem {
  name: string
  version?: string
  license_key?: string
  activation_date: string
  expiry_date: string
}

export const bulkCreateSoftware = async (
  items: BulkCreateSoftwareItem[]
): Promise<{ message: string; created: number; errors: string[] }> => {
  const response = await apiClient.post('/admin/software/bulk', items)
  return response.data
}