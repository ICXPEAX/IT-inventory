import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './contexts/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout/Layout'

import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import MyTickets from './pages/MyTickets'
import CreateTicket from './pages/CreateTicket'
import MyHardware from './pages/MyHardware'
import AdminDashboard from './pages/Admin/AdminDashboard'
import UsersPage from './pages/Admin/UsersPage'
import TicketsPage from './pages/Admin/TicketsPage'
import HardwarePage from './pages/Admin/HardwarePage'
import SoftwarePage from './pages/Admin/SoftwarePage'

import './index.css'

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
            success: {
              duration: 3000,
              iconTheme: {
                primary: '#10b981',
                secondary: '#fff',
              },
            },
            error: {
              duration: 4000,
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            
            <Route element={<ProtectedRoute />}>
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="my-tickets" element={<MyTickets />} />
              <Route path="create-ticket" element={<CreateTicket />} />
              <Route path="my-hardware" element={<MyHardware />} />
            </Route>
            
            <Route element={<ProtectedRoute requireStaff />}>
              <Route path="admin/dashboard" element={<AdminDashboard />} />
              <Route path="admin/users" element={<UsersPage />} />
              <Route path="admin/tickets" element={<TicketsPage />} />
              <Route path="admin/hardware" element={<HardwarePage />} />
              <Route path="admin/software" element={<SoftwarePage />} />
            </Route>
            
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App