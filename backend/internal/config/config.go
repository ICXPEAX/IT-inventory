package config

import (
	"log"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

type Config struct {
	// Server
	ServerPort string
	ServerHost string
	ServerMode string // debug, release, test

	// Database
	DBHost     string
	DBPort     string
	DBUser     string
	DBPassword string
	DBName     string
	DBSSLMode  string
	DBTimezone string

	// JWT
	JWTSecret      string
	JWTExpireHours int

	// Password hashing
	BcryptCost int

	// Pagination
	DefaultPageSize int
	MaxPageSize     int

	// CORS
	AllowedOrigins []string

	// Logging
	LogLevel string
	LogFile  string

	// Application
	AppName    string
	AppVersion string
	AppEnv     string // development, staging, production

	// License notifications
	LicenseExpiryWarningDays int

	// Rate limiting
	RateLimitRequests int
	RateLimitWindow   time.Duration
}

var AppConfig *Config

// LoadConfig загружает конфигурацию из .env файла и переменных окружения
func LoadConfig() (*Config, error) {
	// Загружаем .env файл если существует
	if err := godotenv.Load(); err != nil {
		log.Println("Warning: .env file not found, using environment variables")
	}

	config := &Config{
		// Server settings
		ServerPort: getEnv("SERVER_PORT", "8080"),
		ServerHost: getEnv("SERVER_HOST", "0.0.0.0"),
		ServerMode: getEnv("GIN_MODE", "debug"),

		// Database settings
		DBHost:     getEnv("DB_HOST", "localhost"),
		DBPort:     getEnv("DB_PORT", "5432"),
		DBUser:     getEnv("DB_USER", "postgres"),
		DBPassword: getEnv("DB_PASSWORD", "root"),
		DBName:     getEnv("DB_NAME", "inventory"),
		DBSSLMode:  getEnv("DB_SSL_MODE", "disable"),
		DBTimezone: getEnv("DB_TIMEZONE", "Europe/Moscow"),

		// JWT settings
		JWTSecret:      getEnv("JWT_SECRET", "default-secret-key-change-in-production"),
		JWTExpireHours: getEnvAsInt("JWT_EXPIRE_HOURS", 72),

		// Password hashing
		BcryptCost: getEnvAsInt("BCRYPT_COST", 14),

		// Pagination
		DefaultPageSize: getEnvAsInt("DEFAULT_PAGE_SIZE", 10),
		MaxPageSize:     getEnvAsInt("MAX_PAGE_SIZE", 100),

		// Logging
		LogLevel: getEnv("LOG_LEVEL", "info"),
		LogFile:  getEnv("LOG_FILE", "logs/app.log"),

		// Application
		AppName:    getEnv("APP_NAME", "Inventory Management System"),
		AppVersion: getEnv("APP_VERSION", "1.0.0"),
		AppEnv:     getEnv("APP_ENV", "development"),

		// License notifications (в днях)
		LicenseExpiryWarningDays: getEnvAsInt("LICENSE_EXPIRY_WARNING_DAYS", 30),

		// Rate limiting
		RateLimitRequests: getEnvAsInt("RATE_LIMIT_REQUESTS", 100),
		RateLimitWindow:   time.Duration(getEnvAsInt("RATE_LIMIT_WINDOW_SECONDS", 60)) * time.Second,

		// CORS
		AllowedOrigins: []string{
			"http://localhost:3000",
			"http://localhost:8080",
			"http://localhost:5173", // Vite default
		},
	}

	// Валидация критических параметров
	if err := config.Validate(); err != nil {
		return nil, err
	}

	AppConfig = config
	return config, nil
}

// Validate проверяет обязательные параметры конфигурации
func (c *Config) Validate() error {
	if c.JWTSecret == "default-secret-key-change-in-production" && c.AppEnv == "production" {
		log.Println("WARNING: Using default JWT secret in production environment!")
	}

	if c.DBPassword == "postgres" && c.AppEnv == "production" {
		log.Println("WARNING: Using default database password in production environment!")
	}

	if c.BcryptCost < 10 {
		log.Println("WARNING: Low bcrypt cost may compromise security!")
	}

	return nil
}

// GetDSN возвращает строку подключения к PostgreSQL
func (c *Config) GetDSN() string {
	// Если задан полный URL базы данных, используем его
	if dsn := os.Getenv("DATABASE_URL"); dsn != "" {
		return dsn
	}

	// Иначе собираем из параметров
	return "host=" + c.DBHost +
		" user=" + c.DBUser +
		" password=" + c.DBPassword +
		" dbname=" + c.DBName +
		" port=" + c.DBPort +
		" sslmode=" + c.DBSSLMode +
		" TimeZone=" + c.DBTimezone
}

// GetServerAddress возвращает адрес для запуска сервера
func (c *Config) GetServerAddress() string {
	return c.ServerHost + ":" + c.ServerPort
}

// IsDevelopment проверяет, запущено ли приложение в режиме разработки
func (c *Config) IsDevelopment() bool {
	return c.AppEnv == "development"
}

// IsProduction проверяет, запущено ли приложение в production режиме
func (c *Config) IsProduction() bool {
	return c.AppEnv == "production"
}

// IsDebugMode проверяет, включен ли debug режим Gin
func (c *Config) IsDebugMode() bool {
	return c.ServerMode == "debug"
}

// GetJWTExpiration возвращает время жизни токена
func (c *Config) GetJWTExpiration() time.Duration {
	return time.Duration(c.JWTExpireHours) * time.Hour
}

// Вспомогательные функции для работы с переменными окружения
func getEnv(key, defaultValue string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultValue
}

func getEnvAsInt(key string, defaultValue int) int {
	if value, exists := os.LookupEnv(key); exists {
		if intVal, err := strconv.Atoi(value); err == nil {
			return intVal
		}
		log.Printf("Warning: Invalid integer value for %s, using default %d\n", key, defaultValue)
	}
	return defaultValue
}

func getEnvAsBool(key string, defaultValue bool) bool {
	if value, exists := os.LookupEnv(key); exists {
		if boolVal, err := strconv.ParseBool(value); err == nil {
			return boolVal
		}
		log.Printf("Warning: Invalid boolean value for %s, using default %v\n", key, defaultValue)
	}
	return defaultValue
}

func getEnvAsDuration(key string, defaultValue time.Duration) time.Duration {
	if value, exists := os.LookupEnv(key); exists {
		if duration, err := time.ParseDuration(value); err == nil {
			return duration
		}
		log.Printf("Warning: Invalid duration value for %s, using default %v\n", key, defaultValue)
	}
	return defaultValue
}

// GetLogLevel возвращает уровень логирования
func (c *Config) GetLogLevel() string {
	return c.LogLevel
}

// GetCORSOrigins возвращает разрешенные origins для CORS
func (c *Config) GetCORSOrigins() []string {
	// Если задано в переменных окружения через запятую
	if origins := os.Getenv("CORS_ALLOWED_ORIGINS"); origins != "" {
		return strings.Split(origins, ",")
	}
	return c.AllowedOrigins
}

// PrintConfig выводит текущую конфигурацию (без чувствительных данных)
func (c *Config) PrintConfig() {
	log.Println("=== Application Configuration ===")
	log.Printf("App Name: %s v%s", c.AppName, c.AppVersion)
	log.Printf("Environment: %s", c.AppEnv)
	log.Printf("Server: %s:%s (Mode: %s)", c.ServerHost, c.ServerPort, c.ServerMode)
	log.Printf("Database: %s@%s:%s/%s", c.DBUser, c.DBHost, c.DBPort, c.DBName)
	log.Printf("JWT Expiration: %d hours", c.JWTExpireHours)
	log.Printf("License Warning: %d days before expiry", c.LicenseExpiryWarningDays)
	log.Printf("Rate Limit: %d requests per %v", c.RateLimitRequests, c.RateLimitWindow)
	log.Println("==================================")
}

// LoadTestConfig загружает конфигурацию для тестов
func LoadTestConfig() *Config {
	return &Config{
		ServerPort:               "8081",
		ServerHost:               "localhost",
		ServerMode:               "test",
		DBHost:                   "localhost",
		DBPort:                   "5432",
		DBUser:                   "postgres",
		DBPassword:               "postgres",
		DBName:                   "inventory_test",
		DBSSLMode:                "disable",
		JWTSecret:                "test-secret-key",
		JWTExpireHours:           1,
		BcryptCost:               4, // Меньше для быстрых тестов
		DefaultPageSize:          10,
		MaxPageSize:              50,
		LogLevel:                 "debug",
		AppName:                  "Inventory Test",
		AppVersion:               "test",
		AppEnv:                   "test",
		LicenseExpiryWarningDays: 30,
		RateLimitRequests:        1000,
		RateLimitWindow:          time.Minute,
	}
}
