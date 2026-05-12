import apiClient from './client'
import type { Ticket, CreateTicketRequest, PaginatedResponse } from '../types'

export const getMyTickets = async (): Promise<Ticket[]> => {
  const response = await apiClient.get<Ticket[]>('/my/tickets')
  return response.data
}

export const createTicket = async (data: CreateTicketRequest): Promise<Ticket> => {
  const response = await apiClient.post<Ticket>('/tickets', data)
  return response.data
}

export const deleteTicket = async (id: number): Promise<{ message: string }> => {
  const response = await apiClient.delete(`/tickets/${id}`)
  return response.data
}

export type TicketStatus = Ticket['status']

export interface GetAllTicketsParams {
  page?: number
  limit?: number
  status?: TicketStatus
  user_id?: number
  hardware_id?: number
}

export const getAllTickets = async (
  params: GetAllTicketsParams = {}
): Promise<PaginatedResponse<Ticket>> => {
  const response = await apiClient.get<PaginatedResponse<Ticket>>('/tickets', { params })
  return response.data
}

export const updateTicketStatus = async (id: number, status: string): Promise<Ticket> => {
  const response = await apiClient.put<Ticket>(`/tickets/${id}/status`, { status })
  return response.data
}

export const assignTicketTechnician = async (
  id: number,
  technician_id: number | null
): Promise<Ticket> => {
  const response = await apiClient.put<Ticket>(`/admin/tickets/${id}/technician`, {
    technician_id,
  })
  return response.data
}

export const claimTicket = async (id: number): Promise<Ticket> => {
  const response = await apiClient.post<Ticket>(`/tickets/${id}/claim`)
  return response.data
}

export const getMyTechnicianAssignment = async (): Promise<Ticket | null> => {
  const response = await apiClient.get<{ ticket: Ticket | null }>('/tickets/my-assignment')
  return response.data.ticket ?? null
}

// Admin-only endpoint (useful from admin UI)
export const deleteAnyTicket = async (id: number): Promise<{ message: string }> => {
  const response = await apiClient.delete(`/admin/tickets/${id}`)
  return response.data
}