import React from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

interface ProtectedRouteProps {
  requireAdmin?: boolean
  requireStaff?: boolean
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ requireAdmin = false, requireStaff = false }) => {
  const { isAuthenticated, isAdmin, isStaff } = useAuth()

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to="/dashboard" replace />
  }

  if (requireStaff && !isStaff) {
    return <Navigate to="/dashboard" replace />
  }

  return <Outlet />
}

export default ProtectedRoute