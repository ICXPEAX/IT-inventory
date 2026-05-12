package models

import (
	"time"

	"gorm.io/gorm"
)

// User - Пользователь
type User struct {
	ID        uint           `gorm:"primaryKey" json:"id"`
	Login     string         `gorm:"uniqueIndex;not null" json:"login"` // ФИО
	Password  string         `gorm:"not null" json:"-"`
	Role      string         `gorm:"default:User" json:"role"` // User, Admin, Technician
	CreatedAt time.Time      `json:"created_at"`
	UpdatedAt time.Time      `json:"updated_at"`
	DeletedAt gorm.DeletedAt `gorm:"index" json:"-"`

	// Связи
	Tickets          []*Ticket `gorm:"foreignKey:UserID" json:"tickets,omitempty"`
	AssignedHardware *Hardware `gorm:"foreignKey:UserID" json:"assigned_hardware,omitempty"`
}

// Ticket - Заявка
type Ticket struct {
	ID                   uint           `gorm:"primaryKey" json:"id"`
	UserID               uint           `gorm:"not null;index" json:"user_id"`
	HardwareID           uint           `gorm:"not null;index" json:"hardware_id"`
	Description          string         `gorm:"type:text;not null" json:"description"`
	Status               string         `gorm:"default:Ожидание" json:"status"` // Ожидание, В работе, Выполнено
	AssignedTechnicianID *uint          `gorm:"index;uniqueIndex:idx_ticket_one_per_technician" json:"assigned_technician_id,omitempty"`
	CreatedAt            time.Time      `json:"created_at"`
	UpdatedAt            time.Time      `json:"updated_at"`
	DeletedAt            gorm.DeletedAt `gorm:"index" json:"-"`

	// Связи
	User                 *User     `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Hardware             *Hardware `gorm:"foreignKey:HardwareID" json:"hardware,omitempty"`
	AssignedTechnician   *User     `gorm:"foreignKey:AssignedTechnicianID" json:"assigned_technician,omitempty"`
}

// Hardware - Технические средства (ПК)
type Hardware struct {
	ID              uint           `gorm:"primaryKey" json:"id"`
	Characteristics string         `gorm:"type:text" json:"characteristics"`
	ServiceLife     string         `json:"service_life"`
	InventoryNumber string         `gorm:"uniqueIndex" json:"inventory_number"`
	UserID          *uint          `gorm:"uniqueIndex;index" json:"user_id"`
	CreatedAt       time.Time      `json:"created_at"`
	UpdatedAt       time.Time      `json:"updated_at"`
	DeletedAt       gorm.DeletedAt `gorm:"index" json:"-"`

	// Связи
	User     *User      `gorm:"foreignKey:UserID" json:"user,omitempty"`
	Tickets  []*Ticket  `gorm:"foreignKey:HardwareID" json:"tickets,omitempty"`
	Software []Software `gorm:"many2many:hardware_software;" json:"software,omitempty"`
}

// Software - Программные средства
type Software struct {
	ID             uint           `gorm:"primaryKey" json:"id"`
	Name           string         `gorm:"not null" json:"name"`
	Version        string         `json:"version"`
	LicenseKey     string         `json:"license_key"`
	ActivationDate time.Time      `json:"activation_date"`
	ExpiryDate     time.Time      `json:"expiry_date"`
	CreatedAt      time.Time      `json:"created_at"`
	UpdatedAt      time.Time      `json:"updated_at"`
	DeletedAt      gorm.DeletedAt `gorm:"index" json:"-"`

	// Связи
	Hardware []Hardware `gorm:"many2many:hardware_software;" json:"hardware,omitempty"`
}

// HardwareSoftware - Промежуточная таблица для связи ПК и ПО
type HardwareSoftware struct {
	HardwareID  uint      `gorm:"primaryKey"`
	SoftwareID  uint      `gorm:"primaryKey"`
	InstallDate time.Time `json:"install_date"`
	CreatedAt   time.Time
	UpdatedAt   time.Time
}
