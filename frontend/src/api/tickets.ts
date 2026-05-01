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

// Admin-only endpoint (useful from admin UI)
export const deleteAnyTicket = async (id: number): Promise<{ message: string }> => {
  const response = await apiClient.delete(`/admin/tickets/${id}`)
  return response.data
}