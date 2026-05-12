package routes

import (
	"inventory-app/internal/config"
	"inventory-app/internal/handlers"
	"inventory-app/internal/middleware"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func SetupRouter(cfg *config.Config) *gin.Engine {
	r := gin.New()

	r.Use(gin.Logger())
	r.Use(gin.Recovery())

	// CORS
	corsOrigins := cfg.GetCORSOrigins()
	if len(corsOrigins) > 0 {
		r.Use(cors.New(cors.Config{
			AllowOrigins:     corsOrigins,
			AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
			AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
			ExposeHeaders:    []string{"Content-Length"},
			AllowCredentials: true,
		}))
	}

	// Health check
	r.GET("/api/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status":  "ok",
			"app":     cfg.AppName,
			"version": cfg.AppVersion,
			"env":     cfg.AppEnv,
		})
	})

	// Публичные маршруты
	r.POST("/api/register", handlers.Register) // Регистрация для всех (роль Admin назначает только админ)
	r.POST("/api/login", handlers.Login)

	// Требуется авторизация
	auth := r.Group("/api")
	auth.Use(middleware.AuthMiddleware(cfg))
	{
		// Профиль
		auth.GET("/me", handlers.GetCurrentUser)

		// Заявки (User - свои, Admin/Technician - все)
		auth.GET("/my/tickets", handlers.GetMyTickets)
		auth.POST("/tickets", handlers.CreateTicket)
		auth.DELETE("/tickets/:id", handlers.DeleteMyTicket)

		// Мой ПК
		auth.GET("/my/hardware", handlers.GetMyAssignedHardware)

		// Admin + Technician маршруты
		adminTech := auth.Group("")
		adminTech.Use(middleware.AdminOrTechnician())
		{
			// Просмотр всех заявок (статичные пути — до /tickets/:id)
			adminTech.GET("/tickets", handlers.GetAllTickets)
			adminTech.GET("/tickets/stats", handlers.GetTicketStats)
			adminTech.GET("/tickets/my-assignment", handlers.GetMyTechnicianAssignment)
			adminTech.GET("/tickets/:id", handlers.GetTicketByID)
			adminTech.POST("/tickets/:id/claim", handlers.ClaimTicket)
			adminTech.PUT("/tickets/:id/status", handlers.UpdateTicketStatus)
			adminTech.PUT("/tickets/:id", handlers.UpdateTicket)

			// Просмотр пользователей
			adminTech.GET("/users", handlers.GetAllUsers)
			adminTech.GET("/users/:id", handlers.GetUserByID)

			// Просмотр оборудования и ПО
			adminTech.GET("/hardware", handlers.GetAllHardware)
			adminTech.GET("/hardware/stats", handlers.GetHardwareStats)
			adminTech.GET("/hardware/:id", handlers.GetHardwareByID)
			adminTech.GET("/software", handlers.GetAllSoftware)
			adminTech.GET("/software/stats", handlers.GetSoftwareStats)
			adminTech.GET("/software/expiring", handlers.GetExpiringLicenses)
			adminTech.GET("/software/:id", handlers.GetSoftwareByID)
		}

		// Только Admin маршруты
		admin := auth.Group("/admin")
		admin.Use(middleware.AdminOnly())
		{
			// Управление пользователями
			admin.POST("/users", handlers.CreateUser)
			admin.PUT("/users/:id", handlers.UpdateUser)
			admin.PUT("/users/:id/role", handlers.UpdateUserRole)
			admin.PUT("/users/:id/hardware", handlers.UpdateUserHardware)
			admin.DELETE("/users/:id", handlers.DeleteUser)

			// Управление заявками
			admin.PUT("/tickets/:id/technician", handlers.AssignTicketTechnician)
			admin.DELETE("/tickets/:id", handlers.DeleteAnyTicket)

			// Управление оборудованием
			admin.POST("/hardware", handlers.CreateHardware)
			admin.PUT("/hardware/:id", handlers.UpdateHardware)
			admin.DELETE("/hardware/:id", handlers.DeleteHardware)
			admin.POST("/hardware/:id/software", handlers.AssignSoftwareToHardware)
			admin.DELETE("/hardware/:id/software/:softwareId", handlers.RemoveSoftwareFromHardware)

			// Управление ПО
			admin.POST("/software", handlers.CreateSoftware)
			admin.PUT("/software/:id", handlers.UpdateSoftware)
			admin.DELETE("/software/:id", handlers.DeleteSoftware)
			admin.POST("/software/bulk", handlers.BulkCreateSoftware)
		}
	}

	return r
}
