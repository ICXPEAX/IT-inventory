package handlers

import (
	"fmt"
	"net/http"
	"strconv"
	"time"

	"inventory-app/internal/database"
	"inventory-app/internal/models"

	"github.com/gin-gonic/gin"
)

func parseAPIDate(s string) (time.Time, error) {
	if s == "" {
		return time.Time{}, fmt.Errorf("date is required")
	}
	// Accept plain date from <input type="date">: YYYY-MM-DD
	if t, err := time.Parse("2006-01-02", s); err == nil {
		return t.UTC(), nil
	}
	// Also accept RFC3339 timestamps.
	if t, err := time.Parse(time.RFC3339, s); err == nil {
		return t.UTC(), nil
	}
	return time.Time{}, fmt.Errorf("invalid date format (expected YYYY-MM-DD or RFC3339): %s", s)
}

// BulkCreateSoftware - массовое создание ПО (Admin)
func BulkCreateSoftware(c *gin.Context) {
	var input []struct {
		Name           string `json:"name" binding:"required"`
		Version        string `json:"version"`
		LicenseKey     string `json:"license_key"`
		ActivationDate string `json:"activation_date" binding:"required"`
		ExpiryDate     string `json:"expiry_date" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var software []models.Software
	var errors []string

	for i, item := range input {
		if err := validateSafeText("name", item.Name, true); err != nil {
			errors = append(errors, "Item "+strconv.Itoa(i)+": name: "+err.Error())
			continue
		}
		if err := validateSafeText("version", item.Version, false); err != nil {
			errors = append(errors, "Item "+strconv.Itoa(i)+": version: "+err.Error())
			continue
		}
		if err := validateSafeText("license_key", item.LicenseKey, false); err != nil {
			errors = append(errors, "Item "+strconv.Itoa(i)+": license_key: "+err.Error())
			continue
		}

		act, err := parseAPIDate(item.ActivationDate)
		if err != nil {
			errors = append(errors, "Item "+strconv.Itoa(i)+": activation_date: "+err.Error())
			continue
		}
		exp, err := parseAPIDate(item.ExpiryDate)
		if err != nil {
			errors = append(errors, "Item "+strconv.Itoa(i)+": expiry_date: "+err.Error())
			continue
		}

		if exp.Before(act) {
			errors = append(errors, "Item "+strconv.Itoa(i)+": Expiry date must be after activation date")
			continue
		}

		software = append(software, models.Software{
			Name:           item.Name,
			Version:        item.Version,
			LicenseKey:     item.LicenseKey,
			ActivationDate: act,
			ExpiryDate:     exp,
		})
	}

	if len(software) > 0 {
		if err := database.DB.Create(&software).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create software"})
			return
		}
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Software created",
		"created": len(software),
		"errors":  errors,
	})
}

// GetAllSoftware - получить список всего ПО
func GetAllSoftware(c *gin.Context) {
	var software []models.Software

	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "10"))
	offset := (page - 1) * limit

	status := c.Query("status")
	search := c.Query("search")

	query := database.DB.Model(&models.Software{})

	switch status {
	case "active":
		query = query.Where("expiry_date > ?", time.Now())
	case "expired":
		query = query.Where("expiry_date < ?", time.Now())
	case "expiring":
		query = query.Where("expiry_date BETWEEN ? AND ?", time.Now(), time.Now().AddDate(0, 0, 30))
	}

	if search != "" {
		if err := validateSafeText("search", search, false); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		query = query.Where("name ILIKE ?", "%"+search+"%")
	}

	var total int64
	query.Count(&total)

	query.Preload("Hardware").
		Order("name ASC").
		Limit(limit).Offset(offset).
		Find(&software)

	c.JSON(http.StatusOK, gin.H{
		"data": software,
		"meta": gin.H{
			"total": total,
			"page":  page,
			"limit": limit,
		},
	})
}

// GetSoftwareByID - получить ПО по ID
func GetSoftwareByID(c *gin.Context) {
	id := c.Param("id")
	var software models.Software

	if err := database.DB.Preload("Hardware").First(&software, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Software not found"})
		return
	}

	c.JSON(http.StatusOK, software)
}

// CreateSoftware - создать новое ПО
func CreateSoftware(c *gin.Context) {
	var input struct {
		Name           string `json:"name" binding:"required"`
		Version        string `json:"version"`
		LicenseKey     string `json:"license_key"`
		ActivationDate string `json:"activation_date" binding:"required"`
		ExpiryDate     string `json:"expiry_date" binding:"required"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := validateSafeText("name", input.Name, true); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := validateSafeText("version", input.Version, false); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err := validateSafeText("license_key", input.LicenseKey, false); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	act, err := parseAPIDate(input.ActivationDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "activation_date: " + err.Error()})
		return
	}
	exp, err := parseAPIDate(input.ExpiryDate)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "expiry_date: " + err.Error()})
		return
	}

	if exp.Before(act) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Expiry date must be after activation date"})
		return
	}

	software := models.Software{
		Name:           input.Name,
		Version:        input.Version,
		LicenseKey:     input.LicenseKey,
		ActivationDate: act,
		ExpiryDate:     exp,
	}

	if err := database.DB.Create(&software).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create software"})
		return
	}

	c.JSON(http.StatusCreated, software)
}

// UpdateSoftware - обновить ПО
func UpdateSoftware(c *gin.Context) {
	id := c.Param("id")
	var software models.Software

	if err := database.DB.First(&software, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Software not found"})
		return
	}

	var input struct {
		Name           string `json:"name"`
		Version        string `json:"version"`
		LicenseKey     string `json:"license_key"`
		ActivationDate string `json:"activation_date"`
		ExpiryDate     string `json:"expiry_date"`
	}

	if err := c.ShouldBindJSON(&input); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if input.Name != "" {
		if err := validateSafeText("name", input.Name, true); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		software.Name = input.Name
	}
	if input.Version != "" {
		if err := validateSafeText("version", input.Version, false); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		software.Version = input.Version
	}
	if input.LicenseKey != "" {
		if err := validateSafeText("license_key", input.LicenseKey, false); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
			return
		}
		software.LicenseKey = input.LicenseKey
	}
	if input.ActivationDate != "" {
		act, err := parseAPIDate(input.ActivationDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "activation_date: " + err.Error()})
			return
		}
		software.ActivationDate = act
	}
	if input.ExpiryDate != "" {
		exp, err := parseAPIDate(input.ExpiryDate)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "expiry_date: " + err.Error()})
			return
		}
		if exp.Before(software.ActivationDate) {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Expiry date must be after activation date"})
			return
		}
		software.ExpiryDate = exp
	}

	database.DB.Save(&software)
	c.JSON(http.StatusOK, software)
}

// DeleteSoftware - удалить ПО
func DeleteSoftware(c *gin.Context) {
	id := c.Param("id")

	var software models.Software
	if err := database.DB.Preload("Hardware").First(&software, id).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Software not found"})
		return
	}

	if len(software.Hardware) > 0 {
		c.JSON(http.StatusBadRequest, gin.H{
			"error":          "Cannot delete software that is assigned to hardware",
			"hardware_count": len(software.Hardware),
		})
		return
	}

	if err := database.DB.Delete(&software).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete software"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Software deleted successfully"})
}

// GetExpiringLicenses - получить лицензии с истекающим сроком
func GetExpiringLicenses(c *gin.Context) {
	days, _ := strconv.Atoi(c.DefaultQuery("days", "30"))

	var software []models.Software

	database.DB.Where("expiry_date BETWEEN ? AND ?",
		time.Now(),
		time.Now().AddDate(0, 0, days)).
		Preload("Hardware").
		Order("expiry_date ASC").
		Find(&software)

	c.JSON(http.StatusOK, gin.H{
		"expiring_soon":  software,
		"count":          len(software),
		"days_threshold": days,
	})
}

// GetSoftwareStats - получить статистику по ПО
func GetSoftwareStats(c *gin.Context) {
	var total, active, expired, expiring int64

	database.DB.Model(&models.Software{}).Count(&total)
	database.DB.Model(&models.Software{}).Where("expiry_date > ?", time.Now()).Count(&active)
	database.DB.Model(&models.Software{}).Where("expiry_date < ?", time.Now()).Count(&expired)
	database.DB.Model(&models.Software{}).
		Where("expiry_date BETWEEN ? AND ?", time.Now(), time.Now().AddDate(0, 0, 30)).
		Count(&expiring)

	c.JSON(http.StatusOK, gin.H{
		"total":    total,
		"active":   active,
		"expired":  expired,
		"expiring": expiring,
	})
}
