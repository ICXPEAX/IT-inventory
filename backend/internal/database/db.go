package database

import (
	"fmt"
	"inventory-app/internal/config"
	"inventory-app/internal/models"
	"log"
	"strings"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var DB *gorm.DB

func Connect(cfg *config.Config) {
	dsn := cfg.GetDSN()

	// Логируем DSN без пароля для отладки
	log.Printf("Connecting to database with DSN: %s", maskPassword(dsn))

	// Настройка уровня логирования GORM
	var logLevel logger.LogLevel
	switch cfg.LogLevel {
	case "debug":
		logLevel = logger.Info
	case "info":
		logLevel = logger.Warn
	default:
		logLevel = logger.Error
	}

	gormConfig := &gorm.Config{
		Logger: logger.Default.LogMode(logLevel),
	}

	var err error
	// Пробуем подключиться несколько раз
	for i := 0; i < 3; i++ {
		DB, err = gorm.Open(postgres.Open(dsn), gormConfig)
		if err == nil {
			break
		}
		log.Printf("Attempt %d: Failed to connect to database: %v", i+1, err)
		time.Sleep(2 * time.Second)
	}

	if err != nil {
		log.Fatalf("Failed to connect to database after 3 attempts: %v", err)
	}

	// Настройка пула соединений
	sqlDB, err := DB.DB()
	if err != nil {
		log.Fatal("Failed to get database instance:", err)
	}

	// Максимальное количество открытых соединений
	sqlDB.SetMaxOpenConns(25)
	// Максимальное количество неиспользуемых соединений
	sqlDB.SetMaxIdleConns(10)
	// Время жизни соединения (5 минут)
	sqlDB.SetConnMaxLifetime(5 * time.Minute)
	// Время ожидания соединения
	sqlDB.SetConnMaxIdleTime(1 * time.Minute)

	log.Printf("Database connected successfully to %s", cfg.DBName)

	// Auto Migrate
	if err := AutoMigrate(); err != nil {
		log.Fatal("Migration failed:", err)
	}
}

func AutoMigrate() error {
	log.Println("Running database migrations...")

	err := DB.AutoMigrate(
		&models.User{},
		&models.Hardware{},
		&models.Software{},
		&models.Ticket{},
		&models.HardwareSoftware{},
	)

	if err != nil {
		return fmt.Errorf("migration failed: %w", err)
	}

	log.Println("Database migrations completed successfully")
	return nil
}

// GetDB возвращает экземпляр базы данных
func GetDB() *gorm.DB {
	return DB
}

// Close закрывает соединение с базой данных
func Close() error {
	sqlDB, err := DB.DB()
	if err != nil {
		return err
	}
	return sqlDB.Close()
}

// maskPassword скрывает пароль в DSN для логирования
func maskPassword(dsn string) string {
	// Простая маскировка пароля в строке подключения
	parts := strings.Fields(dsn)
	for i, part := range parts {
		if strings.HasPrefix(part, "password=") {
			parts[i] = "password=****"
		}
	}
	return strings.Join(parts, " ")
}
