import apiClient from './client'
import type { Hardware, PaginatedResponse, HardwareStats } from '../types'

export const getMyHardware = async (): Promise<Hardware> => {
  const response = await apiClient.get<Hardware>('/my/hardware')
  return response.data
}

export const getAllHardware = async (page = 1, limit = 10): Promise<PaginatedResponse<Hardware>> => {
  const response = await apiClient.get<PaginatedResponse<Hardware>>('/hardware', {
    params: { page, limit }
  })
  return response.data
}

export const getHardwareStats = async (): Promise<HardwareStats> => {
  const response = await apiClient.get<HardwareStats>('/hardware/stats')
  return response.data
}

export interface UpsertHardwareRequest {
  characteristics: string
  service_life?: string
  inventory_number: string
  user_id?: number | null
}

export const createHardware = async (data: UpsertHardwareRequest): Promise<Hardware> => {
  const response = await apiClient.post<Hardware>('/admin/hardware', data)
  return response.data
}

export const updateHardware = async (id: number, data: Partial<UpsertHardwareRequest>): Promise<Hardware> => {
  const response = await apiClient.put<Hardware>(`/admin/hardware/${id}`, data)
  return response.data
}

export const deleteHardware = async (id: number): Promise<{ message: string }> => {
  const response = await apiClient.delete(`/admin/hardware/${id}`)
  return response.data
}

export const assignSoftwareToHardware = async (
  hardwareId: number,
  softwareId: number
): Promise<{ message: string }> => {
  const response = await apiClient.post(`/admin/hardware/${hardwareId}/software`, { software_id: softwareId })
  return response.data
}

export const removeSoftwareFromHardware = async (
  hardwareId: number,
  softwareId: number
): Promise<{ message: string }> => {
  const response = await apiClient.delete(`/admin/hardware/${hardwareId}/software/${softwareId}`)
  return response.data
}