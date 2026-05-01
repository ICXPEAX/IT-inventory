import React from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import {
  FiHome,
  FiFileText,
  FiPlusCircle,
  FiMonitor,
  FiUsers,
  FiPackage,
  FiBarChart2,
} from 'react-icons/fi'

export type SidebarLink = {
  to: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  label: string
}

export function getSidebarLinks(isStaff: boolean): SidebarLink[] {
  const userLinks: SidebarLink[] = [
    { to: '/dashboard', icon: FiHome, label: 'Главная' },
    { to: '/my-tickets', icon: FiFileText, label: 'Мои заявки' },
    { to: '/create-ticket', icon: FiPlusCircle, label: 'Создать заявку' },
    { to: '/my-hardware', icon: FiMonitor, label: 'Мой компьютер' },
  ]

  const adminLinks: SidebarLink[] = [
    { to: '/admin/dashboard', icon: FiBarChart2, label: 'Панель управления' },
    { to: '/admin/users', icon: FiUsers, label: 'Пользователи' },
    { to: '/admin/tickets', icon: FiFileText, label: 'Все заявки' },
    { to: '/admin/hardware', icon: FiMonitor, label: 'Оборудование' },
    { to: '/admin/software', icon: FiPackage, label: 'Программы' },
  ]

  return isStaff ? [...userLinks, ...adminLinks] : userLinks
}

export const SidebarNav: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { isStaff } = useAuth()
  const links = getSidebarLinks(isStaff)

  return (
    <nav className="p-4 space-y-1">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
              isActive ? 'bg-primary-50 text-primary-700 font-medium' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }`
          }
        >
          <link.icon size={20} />
          <span className="text-sm">{link.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

const Sidebar: React.FC = () => {
  return (
    <aside className="hidden lg:block w-64 bg-white border-r border-gray-200 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto">
      <SidebarNav />
    </aside>
  )
}

export default Sidebar