package main

import (
	"log"
	"os"
	"os/signal"
	"syscall"

	"inventory-app/internal/config"
	"inventory-app/internal/database"
	"inventory-app/internal/routes"

	"github.com/gin-gonic/gin"
)

func main() {
	// Загружаем конфигурацию
	cfg, err := config.LoadConfig()
	if err != nil {
		log.Fatal("Failed to load config:", err)
	}

	// Выводим конфигурацию (без чувствительных данных)
	cfg.PrintConfig()

	// Устанавливаем режим Gin
	gin.SetMode(cfg.ServerMode)

	// Подключаемся к базе данных
	database.Connect(cfg)
	defer database.Close()

	// Настраиваем роутер
	r := routes.SetupRouter(cfg)

	// Graceful shutdown
	go func() {
		address := cfg.GetServerAddress()
		log.Printf("Server starting on %s", address)
		log.Printf("Environment: %s", cfg.AppEnv)
		log.Printf("API Documentation: http://%s/api/health", address)

		if err := r.Run(address); err != nil {
			log.Fatal("Failed to start server:", err)
		}
	}()

	// Ожидаем сигнал завершения
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("Shutting down server...")
	log.Println("Server stopped")
}
