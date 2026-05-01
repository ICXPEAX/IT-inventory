import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { FiLogOut, FiMenu, FiUser, FiX } from 'react-icons/fi'

const Header: React.FC<{ mobileMenuOpen?: boolean; onToggleMobileMenu?: () => void }> = ({
  mobileMenuOpen = false,
  onToggleMobileMenu,
}) => {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <header className="bg-white shadow-sm sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link to="/dashboard" className="flex items-center">
            <h1 className="text-xl font-bold text-gray-800">
              📋 Учет ТС и ПО
            </h1>
          </Link>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onToggleMobileMenu}
              className="btn btn-ghost p-2 lg:hidden"
              aria-label={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
              title={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
            >
              {mobileMenuOpen ? <FiX size={22} /> : <FiMenu size={22} />}
            </button>

            <div className="flex items-center gap-2">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-lg">
                <FiUser className="text-gray-600" size={18} />
                <span className="text-sm font-medium text-gray-700">
                  {user?.login}
                </span>
              </div>
              
              {user?.role === 'Admin' && (
                <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-500 text-white">
                  Админ
                </span>
              )}

              {user?.role === 'Technician' && (
                <span className="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-600 text-white">
                  Техник
                </span>
              )}
            </div>

            <button
              onClick={handleLogout}
              className="btn btn-ghost p-2"
              title="Выйти"
            >
              <FiLogOut size={20} />
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}

export default Header