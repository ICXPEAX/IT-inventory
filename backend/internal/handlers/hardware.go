package handlers

import (
	"errors"
	"net/http"
	"strings"
	"strconv"

	"inventory-app/internal/database"
	"inventory-app/internal/models"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
)

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		return pgErr.Code == "23505"
	}
	return false
}

// GetAllHardware - получить список всего оборудования
func GetAllHardware(c *gin.Context) {
	var hardware []models.Hardware

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	offset := (page - 1) * limit

	var total int64
	database.DB.Model(&models.Hardware{}).Count(&total)

	database.DB.Preload("User").Preload("Software").
		Limit(limit).Offset(offset).
		Find(&hardware)

	c.JSON(http.StatusOK, gin.H{
		"data": hardware,
		"meta": gin.H{
			"total": total,
			"page":  page,
			"limit": limit,
		},
	})
}

// GetHardwareByID - получить оборудование по ID
func GetHardwareByID(c *gin.Context) {
	id := c.Param("id")
	var hardware models.Hardware

	if err := database.DB.Preload("User").Preload("Software").Preload("Tickets").
		First(&hardware, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Hardware not found"})
		return
	}

	c.JSON(http.StatusOK, hardware)
}

// CreateHardware - создать новое оборудование (Admin)
func CreateHardware(c *gin.Context) {
	var input struct {
		Characteristics string `json:"characteristics" binding:"required"`
		ServiceLife     string `json:"service_life"`
		InventoryNumber string `json:"inventory_number" binding:"required"`
		UserID          *uint  `json:"user_id"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := validateSafeText("inventory_number", input.InventoryNumber, true); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := validateSafeText("service_life", input.ServiceLife, false); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Проверяем уникальность инвентарного номера
	var existing models.Hardware
	if err := database.DB.Where("inventory_number = ?", input.InventoryNumber).First(&existing).Error; err == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Hardware with this inventory number already exists"})
		return
	}

	// Если указан пользователь, проверяем его существование и не закреплен ли он за другим ПК
	if input.UserID != nil {
		var user models.User
		if err := database.DB.First(&user, *input.UserID).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
			return
		}

		var existingHW models.Hardware
		if err := database.DB.Where("user_id = ?", *input.UserID).First(&existingHW).Error; err == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "User already assigned to another hardware"})
			return
		}
	}

	hardware := models.Hardware{
		Characteristics: input.Characteristics,
		ServiceLife:     input.ServiceLife,
		InventoryNumber: input.InventoryNumber,
		UserID:          input.UserID,
	}

	if err := database.DB.Create(&hardware).Error; err != nil {
		// Safety net: handle race/constraint errors gracefully (e.g. unique user_id).
		if isUniqueViolation(err) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "User already assigned to another hardware"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create hardware"})
		return
	}

	c.JSON(http.StatusCreated, hardware)
}

// UpdateHardware - обновить оборудование (Admin)
func UpdateHardware(c *gin.Context) {
	id := c.Param("id")
	var hardware models.Hardware

	if err := database.DB.First(&hardware, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Hardware not found"})
		return
	}

	// We need to distinguish between "user_id omitted" and "user_id: null".
	var raw map[string]any
	if err := c.ShouldBindJSON(&raw); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if v, ok := raw["characteristics"]; ok {
		if s, ok := v.(string); ok && strings.TrimSpace(s) != "" {
			hardware.Characteristics = s
		}
	}
	if v, ok := raw["service_life"]; ok {
		if s, ok := v.(string); ok && strings.TrimSpace(s) != "" {
			if err := validateSafeText("service_life", s, false); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
				return
			}
			hardware.ServiceLife = s
		}
	}
	if v, ok := raw["inventory_number"]; ok {
		s, _ := v.(string)
		s = strings.TrimSpace(s)
		if s != "" && s != hardware.InventoryNumber {
		if err := validateSafeText("inventory_number", s, true); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		var existing models.Hardware
			if err := database.DB.Where("inventory_number = ? AND id != ?", s, id).First(&existing).Error; err == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Hardware with this inventory number already exists"})
			return
		}
			hardware.InventoryNumber = s
		}
	}

	if _, ok := raw["user_id"]; ok {
		// explicit update of assignment
		if raw["user_id"] == nil {
			hardware.UserID = nil
		} else {
			// JSON numbers decode as float64
			f, ok := raw["user_id"].(float64)
			if !ok || f <= 0 {
				c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user_id"})
				return
			}
			uid := uint(f)
			var user models.User
			if err := database.DB.First(&user, uid).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
				return
			}
			var existingHW models.Hardware
			if err := database.DB.Where("user_id = ? AND id != ?", uid, id).First(&existingHW).Error; err == nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": "User already assigned to another hardware"})
				return
			}
			hardware.UserID = &uid
		}
	}

	if err := database.DB.Save(&hardware).Error; err != nil {
		if isUniqueViolation(err) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "User already assigned to another hardware"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update hardware"})
		return
	}
	c.JSON(http.StatusOK, hardware)
}

// DeleteHardware - удалить оборудование (Admin)
func DeleteHardware(c *gin.Context) {
	id := c.Param("id")

	// With soft delete, unique indexes still apply. So we must unassign user_id
	// and clear software associations BEFORE delete, in one transaction.
	if err := database.DB.Transaction(func(tx *gorm.DB) error {
		var hw models.Hardware
		if err := tx.First(&hw, id).Error; err != nil {
			return err
		}

		// Delete all repair tickets for this PC
		if err := tx.Where("hardware_id = ?", id).Delete(&models.Ticket{}).Error; err != nil {
			return err
		}

		hw.UserID = nil
		if err := tx.Save(&hw).Error; err != nil {
			return err
		}
		if err := tx.Model(&hw).Association("Software").Clear(); err != nil {
			return err
		}
		return tx.Delete(&hw).Error
	}); err != nil {
		// translate common errors
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "Hardware not found"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete hardware"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Hardware deleted successfully"})
}

// AssignSoftwareToHardware - привязать ПО к оборудованию (Admin)
func AssignSoftwareToHardware(c *gin.Context) {
	hardwareID := c.Param("id")

	var input struct {
		SoftwareID uint `json:"software_id" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var hardware models.Hardware
	var software models.Software

	if err := database.DB.First(&hardware, hardwareID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Hardware not found"})
		return
	}

	if err := database.DB.First(&software, input.SoftwareID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Software not found"})
		return
	}

	// Проверяем, не привязано ли уже это ПО к данному оборудованию
	var count int64
	database.DB.Table("hardware_software").
		Where("hardware_id = ? AND software_id = ?", hardwareID, input.SoftwareID).
		Count(&count)

	if count > 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Software already assigned to this hardware"})
		return
	}

	if err := database.DB.Model(&hardware).Association("Software").Append(&software); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to assign software"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Software assigned successfully"})
}

// RemoveSoftwareFromHardware - отвязать ПО от оборудования (Admin)
func RemoveSoftwareFromHardware(c *gin.Context) {
	hardwareID := c.Param("id")
	softwareID := c.Param("softwareId")

	var hardware models.Hardware
	var software models.Software

	if err := database.DB.First(&hardware, hardwareID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Hardware not found"})
		return
	}

	if err := database.DB.First(&software, softwareID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Software not found"})
		return
	}

	if err := database.DB.Model(&hardware).Association("Software").Delete(&software); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to remove software"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Software removed successfully"})
}

// GetHardwareStats - получить статистику по оборудованию
func GetHardwareStats(c *gin.Context) {
	var total, assigned, unassigned int64

	database.DB.Model(&models.Hardware{}).Count(&total)
	database.DB.Model(&models.Hardware{}).Where("user_id IS NOT NULL").Count(&assigned)
	database.DB.Model(&models.Hardware{}).Where("user_id IS NULL").Count(&unassigned)

	c.JSON(http.StatusOK, gin.H{
		"total":      total,
		"assigned":   assigned,
		"unassigned": unassigned,
	})
}

// GetMyAssignedHardware - получить ПК текущего пользователя
func GetMyAssignedHardware(c *gin.Context) {
	userID, _ := c.Get("userID")
	var hw models.Hardware

	err := database.DB.Preload("Software").Where("user_id = ?", userID).First(&hw).Error
	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"message": "No hardware assigned"})
		return
	}

	c.JSON(http.StatusOK, hw)
}
