package handlers

import (
	"net/http"
	"strconv"
	"time"

	"inventory-app/internal/database"
	"inventory-app/internal/models"

	"github.com/gin-gonic/gin"
)

// GetMyTickets - получить свои заявки (все роли)
func GetMyTickets(c *gin.Context) {
	userID, _ := c.Get("userID")

	var tickets []models.Ticket
	database.DB.Preload("Hardware").Preload("User").
		Where("user_id = ?", userID).
		Order("created_at DESC").
		Find(&tickets)

	c.JSON(http.StatusOK, tickets)
}

// GetAllTickets - получить все заявки (Admin, Technician)
func GetAllTickets(c *gin.Context) {
	var tickets []models.Ticket

	// Фильтры
	status := c.Query("status")
	userID := c.Query("user_id")
	hardwareID := c.Query("hardware_id")

	// Пагинация
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	offset := (page - 1) * limit

	query := database.DB.Model(&models.Ticket{}).
		Preload("User").Preload("Hardware")

	if status != "" {
		query = query.Where("status = ?", status)
	}
	if userID != "" {
		query = query.Where("user_id = ?", userID)
	}
	if hardwareID != "" {
		query = query.Where("hardware_id = ?", hardwareID)
	}

	var total int64
	query.Count(&total)

	query.Order("created_at DESC").
		Limit(limit).Offset(offset).
		Find(&tickets)

	c.JSON(http.StatusOK, gin.H{
		"data": tickets,
		"meta": gin.H{
			"total": total,
			"page":  page,
			"limit": limit,
		},
	})
}

// GetTicketByID - получить заявку по ID (Admin, Technician)
func GetTicketByID(c *gin.Context) {
	id := c.Param("id")

	var ticket models.Ticket
	if err := database.DB.Preload("User").Preload("Hardware").
		First(&ticket, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Ticket not found"})
		return
	}

	// Проверяем доступ
	userID, _ := c.Get("userID")
	role, _ := c.Get("role")

	if role != "Admin" && role != "Technician" && ticket.UserID != userID.(uint) {
		c.JSON(http.StatusForbidden, gin.H{"error": "Access denied"})
		return
	}

	c.JSON(http.StatusOK, ticket)
}

// CreateTicket - создать заявку (все роли)
func CreateTicket(c *gin.Context) {
	var input struct {
		HardwareID  uint   `json:"hardware_id" binding:"required"`
		Description string `json:"description" binding:"required,min=10"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("userID")

	// Проверяем существование ПК
	var hw models.Hardware
	if err := database.DB.First(&hw, input.HardwareID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Hardware not found"})
		return
	}

	ticket := models.Ticket{
		UserID:      userID.(uint),
		HardwareID:  input.HardwareID,
		Description: input.Description,
		Status:      "Ожидание",
	}

	database.DB.Create(&ticket)
	database.DB.Preload("User").Preload("Hardware").First(&ticket, ticket.ID)

	c.JSON(http.StatusCreated, ticket)
}

// UpdateTicket - обновить заявку (Admin, Technician)
func UpdateTicket(c *gin.Context) {
	id := c.Param("id")

	var ticket models.Ticket
	if err := database.DB.First(&ticket, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Ticket not found"})
		return
	}

	var input struct {
		Description string `json:"description"`
		HardwareID  *uint  `json:"hardware_id"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if input.Description != "" {
		ticket.Description = input.Description
	}
	if input.HardwareID != nil {
		var hw models.Hardware
		if err := database.DB.First(&hw, *input.HardwareID).Error; err != nil {
			c.JSON(http.StatusNotFound, gin.H{"error": "Hardware not found"})
			return
		}
		ticket.HardwareID = *input.HardwareID
	}

	ticket.UpdatedAt = time.Now()
	database.DB.Save(&ticket)

	c.JSON(http.StatusOK, ticket)
}

// UpdateTicketStatus - изменить статус заявки (Admin, Technician)
func UpdateTicketStatus(c *gin.Context) {
	var input struct {
		Status string `json:"status" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	validStatuses := map[string]bool{
		"Ожидание":  true,
		"В работе":  true,
		"Выполнено": true,
	}

	if !validStatuses[input.Status] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid status. Must be: Ожидание, В работе, Выполнено"})
		return
	}

	ticketID := c.Param("id")
	var ticket models.Ticket
	if err := database.DB.First(&ticket, ticketID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Ticket not found"})
		return
	}

	ticket.Status = input.Status
	database.DB.Save(&ticket)

	c.JSON(http.StatusOK, ticket)
}

// DeleteMyTicket - удалить свою заявку (все роли)
func DeleteMyTicket(c *gin.Context) {
	userID, _ := c.Get("userID")
	role, _ := c.Get("role")
	ticketID := c.Param("id")

	var ticket models.Ticket
	if err := database.DB.First(&ticket, ticketID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Ticket not found"})
		return
	}

	// Админ и тех. специалист могут удалять любые заявки
	if role != "Admin" && role != "Technician" {
		// Обычный пользователь может удалять только свои заявки в статусе "Ожидание"
		if ticket.UserID != userID.(uint) {
			c.JSON(http.StatusForbidden, gin.H{"error": "You can only delete your own tickets"})
			return
		}
		if ticket.Status != "Ожидание" {
			c.JSON(http.StatusForbidden, gin.H{"error": "Can only delete tickets with status 'Ожидание'"})
			return
		}
	}

	database.DB.Delete(&ticket)
	c.JSON(http.StatusOK, gin.H{"message": "Ticket deleted successfully"})
}

// DeleteAnyTicket - удалить любую заявку (Admin)
func DeleteAnyTicket(c *gin.Context) {
	ticketID := c.Param("id")

	var ticket models.Ticket
	if err := database.DB.First(&ticket, ticketID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Ticket not found"})
		return
	}

	database.DB.Delete(&ticket)
	c.JSON(http.StatusOK, gin.H{"message": "Ticket deleted successfully"})
}

// GetTicketStats - получить статистику по заявкам (Admin, Technician)
func GetTicketStats(c *gin.Context) {
	var total, pending, inProgress, completed int64

	database.DB.Model(&models.Ticket{}).Count(&total)
	database.DB.Model(&models.Ticket{}).Where("status = ?", "Ожидание").Count(&pending)
	database.DB.Model(&models.Ticket{}).Where("status = ?", "В работе").Count(&inProgress)
	database.DB.Model(&models.Ticket{}).Where("status = ?", "Выполнено").Count(&completed)

	c.JSON(http.StatusOK, gin.H{
		"total":       total,
		"pending":     pending,
		"in_progress": inProgress,
		"completed":   completed,
	})
}
