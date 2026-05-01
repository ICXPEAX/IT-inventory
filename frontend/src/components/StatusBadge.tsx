import React from 'react'

interface StatusBadgeProps {
  status: 'Ожидание' | 'В работе' | 'Выполнено' | string
  size?: 'sm' | 'md'
}

const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const getStatusConfig = () => {
    switch (status) {
      case 'Ожидание':
        return { className: 'status-new', text: 'Ожидание' }
      case 'В работе':
        return { className: 'status-progress', text: 'В работе' }
      case 'Выполнено':
        return { className: 'status-completed', text: 'Выполнено' }
      default:
        return { className: 'bg-gray-100 text-gray-800', text: status }
    }
  }

  const config = getStatusConfig()
  const sizeClass = size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1'

  return (
    <span className={`status-badge ${config.className} ${sizeClass}`}>
      {config.text}
    </span>
  )
}

export default StatusBadge