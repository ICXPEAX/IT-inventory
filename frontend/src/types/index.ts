export interface User {
  id: number
  login: string
  role: 'User' | 'Admin' | 'Technician'
  created_at: string
  updated_at: string
  assigned_hardware?: Hardware | null
}

export interface Hardware {
  id: number
  characteristics: string
  service_life: string
  inventory_number: string
  user_id: number | null
  created_at: string
  updated_at: string
  user?: User
  software?: Software[]
}

export interface Software {
  id: number
  name: string
  version: string
  license_key: string
  activation_date: string
  expiry_date: string
  created_at: string
  updated_at: string
  hardware?: Hardware[]
}

export interface Ticket {
  id: number
  user_id: number
  hardware_id: number
  description: string
  status: 'Ожидание' | 'В работе' | 'Выполнено'
  assigned_technician_id?: number | null
  created_at: string
  updated_at: string
  user?: User
  hardware?: Hardware
  assigned_technician?: User | null
}

export interface LoginRequest {
  login: string
  password: string
}

export interface RegisterRequest {
  login: string
  password: string
  role?: string
}

export interface AuthResponse {
  token: string
  role: string
  user: {
    id: number
    login: string
    role: string
  }
}

export interface CreateTicketRequest {
  hardware_id: number
  description: string
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    total: number
    page: number
    limit: number
  }
}

export interface HardwareStats {
  total: number
  assigned: number
  unassigned: number
}

export interface SoftwareStats {
  total: number
  active: number
  expired: number
  expiring: number
}