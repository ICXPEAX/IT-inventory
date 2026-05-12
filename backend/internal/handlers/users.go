package handlers

import (
	"errors"
	"net/http"
	"strconv"
	"strings"

	"inventory-app/internal/database"
	"inventory-app/internal/models"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// GetAllUsers - получить список всех пользователей (Admin, Technician)
func GetAllUsers(c *gin.Context) {
	var users []models.User

	// Пагинация
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	offset := (page - 1) * limit

	// Поиск
	search := c.Query("search")

	query := database.DB.Model(&models.User{}).Select("id, login, role, created_at, updated_at")

	if search != "" {
		if err := validateSafeText("search", search, false); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		query = query.Where("login ILIKE ?", "%"+search+"%")
	}

	if roleFilter := strings.TrimSpace(c.Query("role")); roleFilter != "" {
		validRoles := map[string]bool{"User": true, "Admin": true, "Technician": true}
		if !validRoles[roleFilter] {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role filter"})
			return
		}
		query = query.Where("role = ?", roleFilter)
	}

	var total int64
	query.Count(&total)

	query.Preload("AssignedHardware").
		Preload("Tickets").
		Limit(limit).Offset(offset).
		Find(&users)

	c.JSON(http.StatusOK, gin.H{
		"data": users,
		"meta": gin.H{
			"total": total,
			"page":  page,
			"limit": limit,
		},
	})
}

// GetUserByID - получить пользователя по ID (Admin, Technician)
func GetUserByID(c *gin.Context) {
	id := c.Param("id")

	var user models.User
	if err := database.DB.Preload("AssignedHardware").
		Preload("Tickets").
		First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	user.Password = ""
	c.JSON(http.StatusOK, user)
}

// CreateUser - создать пользователя (Admin)
func CreateUser(c *gin.Context) {
	var input struct {
		Login    string `json:"login" binding:"required"`
		Password string `json:"password" binding:"required,min=6"`
		Role     string `json:"role" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := validateSafeText("login", input.Login, true); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Проверяем роль
	validRoles := map[string]bool{"User": true, "Admin": true, "Technician": true}
	if !validRoles[input.Role] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role. Must be: User, Admin, or Technician"})
		return
	}

	// Проверяем, существует ли пользователь с таким логином
	var existingUser models.User
	if err := database.DB.Where("login = ?", input.Login).First(&existingUser).Error; err == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "User with this login already exists"})
		return
	}

	hashedPassword, _ := bcrypt.GenerateFromPassword([]byte(input.Password), 14)

	user := models.User{
		Login:    input.Login,
		Password: string(hashedPassword),
		Role:     input.Role,
	}

	if err := database.DB.Create(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create user"})
		return
	}

	user.Password = ""
	c.JSON(http.StatusCreated, gin.H{"message": "User created successfully", "user": user})
}

// UpdateUser - обновить пользователя (Admin)
func UpdateUser(c *gin.Context) {
	id := c.Param("id")

	var user models.User
	if err := database.DB.First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	var input struct {
		Login    string `json:"login"`
		Password string `json:"password"`
		Role     string `json:"role"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if input.Login != "" {
		if err := validateSafeText("login", input.Login, true); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		// Проверяем уникальность логина
		var existingUser models.User
		if err := database.DB.Where("login = ? AND id != ?", input.Login, id).First(&existingUser).Error; err == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "User with this login already exists"})
			return
		}
		user.Login = input.Login
	}

	if input.Password != "" {
		if len(input.Password) < 6 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Password must be at least 6 characters"})
			return
		}
		hashedPassword, _ := bcrypt.GenerateFromPassword([]byte(input.Password), 14)
		user.Password = string(hashedPassword)
	}

	if input.Role != "" {
		validRoles := map[string]bool{"User": true, "Admin": true, "Technician": true}
		if !validRoles[input.Role] {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role. Must be: User, Admin, or Technician"})
			return
		}
		user.Role = input.Role
	}

	database.DB.Save(&user)
	user.Password = ""
	c.JSON(http.StatusOK, user)
}

// UpdateUserRole - изменить роль пользователя (Admin)
func UpdateUserRole(c *gin.Context) {
	var input struct {
		Role string `json:"role" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	validRoles := map[string]bool{"User": true, "Admin": true, "Technician": true}
	if !validRoles[input.Role] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid role. Must be: User, Admin, or Technician"})
		return
	}

	userID := c.Param("id")
	var user models.User
	if err := database.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	user.Role = input.Role
	database.DB.Save(&user)

	user.Password = ""
	c.JSON(http.StatusOK, user)
}

// DeleteUser - удалить пользователя (Admin)
func DeleteUser(c *gin.Context) {
	id := c.Param("id")

	var user models.User
	if err := database.DB.Preload("AssignedHardware").Preload("Tickets").First(&user, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Запрещаем удаление самого себя
	currentUserID, _ := c.Get("userID")
	if user.ID == currentUserID.(uint) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Cannot delete yourself"})
		return
	}

	// Проверяем, есть ли активное оборудование
	if user.AssignedHardware != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "Cannot delete user with assigned hardware. Unassign hardware first.",
		})
		return
	}

	// Проверяем, есть ли активные заявки
	for _, ticket := range user.Tickets {
		if ticket.Status != "Выполнено" {
			c.JSON(http.StatusBadRequest, gin.H{
				"error": "Cannot delete user with active tickets",
			})
			return
		}
	}

	if err := database.DB.Delete(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete user"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "User deleted successfully"})
}

// UpdateUserHardware - изменить закрепленный ПК за пользователем (Admin)
// Body: { "hardware_id": <number|null> }
func UpdateUserHardware(c *gin.Context) {
	userIDStr := c.Param("id")
	uid64, err := strconv.ParseUint(userIDStr, 10, 64)
	if err != nil || uid64 == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user id"})
		return
	}
	userID := uint(uid64)

	// Need to distinguish between omitted and explicit null
	var raw map[string]any
	if err := c.ShouldBindJSON(&raw); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if _, ok := raw["hardware_id"]; !ok {
		c.JSON(http.StatusBadRequest, gin.H{"error": "hardware_id is required"})
		return
	}

	var newHardwareID *uint
	if raw["hardware_id"] == nil {
		newHardwareID = nil
	} else {
		f, ok := raw["hardware_id"].(float64)
		if !ok || f <= 0 {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid hardware_id"})
			return
		}
		tmp := uint(f)
		newHardwareID = &tmp
	}

	if err := database.DB.Transaction(func(tx *gorm.DB) error {
		var user models.User
		if err := tx.First(&user, userID).Error; err != nil {
			return err
		}

		// Clear current hardware assignment for this user
		if err := tx.Model(&models.Hardware{}).
			Where("user_id = ?", userID).
			Update("user_id", nil).Error; err != nil {
			return err
		}

		if newHardwareID == nil {
			return nil
		}

		var hw models.Hardware
		if err := tx.First(&hw, *newHardwareID).Error; err != nil {
			return err
		}
		// If hardware already assigned to another user, block
		if hw.UserID != nil && *hw.UserID != userID {
			return errors.New("hardware already assigned")
		}
		hw.UserID = &userID
		return tx.Save(&hw).Error
	}); err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			c.JSON(http.StatusNotFound, gin.H{"error": "User or hardware not found"})
			return
		}
		if err.Error() == "hardware already assigned" {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Hardware already assigned to another user"})
			return
		}
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update user hardware"})
		return
	}

	// Return updated user with assigned hardware
	var user models.User
	if err := database.DB.Preload("AssignedHardware").First(&user, userID).Error; err != nil {
		c.JSON(http.StatusOK, gin.H{"message": "Updated"})
		return
	}
	user.Password = ""
	c.JSON(http.StatusOK, user)
}
