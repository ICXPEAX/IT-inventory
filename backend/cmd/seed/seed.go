package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"strings" // Добавьте эту строку
	"time"

	"inventory-app/internal/config"
	"inventory-app/internal/database"
	"inventory-app/internal/models"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

var (
	// Флаги командной строки
	cleanDB    = flag.Bool("clean", false, "Очистить базу данных перед заполнением")
	adminOnly  = flag.Bool("admin-only", false, "Создать только администратора")
	fullData   = flag.Bool("full", false, "Создать полный набор тестовых данных")
	demoData   = flag.Bool("demo", false, "Создать демо-данные для презентации")
	resetAdmin = flag.Bool("reset-admin", false, "Сбросить пароль администратора")
	showHelp   = flag.Bool("help", false, "Показать справку")
)

func main() {
	flag.Parse()

	if *showHelp {
		printHelp()
		return
	}

	printBanner()

	// Загружаем конфигурацию
	cfg, err := config.LoadConfig()
	if err != nil {
		log.Fatal("❌ Failed to load config:", err)
	}

	// Подключаемся к базе данных
	database.Connect(cfg)
	defer database.Close()

	db := database.DB

	fmt.Println("\n📦 Начинаем заполнение базы данных...")

	// Очистка базы данных если нужно
	if *cleanDB {
		fmt.Println("\n🧹 Очистка базы данных...")
		cleanDatabase(db)
	}

	// Сброс пароля администратора
	if *resetAdmin {
		fmt.Println("\n🔑 Сброс пароля администратора...")
		resetAdminPassword(db)
		return
	}

	// Создаем администратора
	admin := createAdmin(db)
	fmt.Printf("✅ Администратор создан: %s (ID: %d)\n", admin.Login, admin.ID)

	// Если только админ, то выходим
	if *adminOnly {
		printSummary(db)
		return
	}

	// Создаем обычных пользователей
	users := createUsers(db)
	fmt.Printf("✅ Создано %d пользователей\n", len(users))

	// Создаем программное обеспечение
	software := createSoftware(db)
	fmt.Printf("✅ Создано %d программных продуктов\n", len(software))

	// Создаем оборудование
	hardware := createHardware(db, users)
	fmt.Printf("✅ Создано %d единиц оборудования\n", len(hardware))

	// Привязываем ПО к оборудованию
	assignSoftwareToHardware(db, hardware, software)
	fmt.Println("✅ ПО привязано к оборудованию")

	// Создаем заявки
	tickets := createTickets(db, users, hardware)
	fmt.Printf("✅ Создано %d заявок\n", len(tickets))

	if *fullData || *demoData {
		fmt.Println("\n📊 Создание дополнительных тестовых данных...")
		createAdditionalData(db, users, hardware)
		fmt.Println("✅ Дополнительные данные созданы")
	}

	if *demoData {
		fmt.Println("\n🎯 Создание демонстрационных данных...")
		createDemoData(db)
		fmt.Println("✅ Демо-данные созданы")
	}

	// Исправленная строка
	fmt.Println("\n" + strings.Repeat("=", 50))
	fmt.Println("🎉 Заполнение базы данных успешно завершено!")
	printSummary(db)
	printCredentials()
}

// printBanner выводит баннер приложения
func printBanner() {
	fmt.Println(`
╔══════════════════════════════════════════════════════╗
║                                                      ║
║   📋 Система учета технических средств и ПО          ║
║   Database Seed Tool                                 ║
║                                                      ║
╚══════════════════════════════════════════════════════╝`)
}

// printHelp выводит справку по использованию
func printHelp() {
	fmt.Println(`
🔧 Использование: go run cmd/seed.go [флаги]

Доступные флаги:
  --clean        Очистить базу данных перед заполнением
  --admin-only   Создать только администратора
  --full         Создать полный набор тестовых данных
  --demo         Создать демо-данные для презентации
  --reset-admin  Сбросить пароль администратора
  --help         Показать эту справку

Примеры:
  go run cmd/seed.go                        # Базовое заполнение
  go run cmd/seed.go --clean --full         # Полная очистка и заполнение
  go run cmd/seed.go --admin-only           # Только администратор
  go run cmd/seed.go --reset-admin          # Сброс пароля админа
  go run cmd/seed.go --clean --demo         # Демо-данные для презентации
	`)
}

// cleanDatabase очищает все таблицы
func cleanDatabase(db *gorm.DB) {
	fmt.Println("   🗑️  Удаление существующих данных...")

	// Удаляем данные в правильном порядке (из-за внешних ключей)
	db.Exec("DELETE FROM hardware_software")
	db.Exec("DELETE FROM tickets")
	db.Exec("DELETE FROM hardware")
	db.Exec("DELETE FROM software")
	db.Exec("DELETE FROM users")

	// Сбрасываем автоинкремент
	db.Exec("ALTER SEQUENCE users_id_seq RESTART WITH 1")
	db.Exec("ALTER SEQUENCE hardware_id_seq RESTART WITH 1")
	db.Exec("ALTER SEQUENCE software_id_seq RESTART WITH 1")
	db.Exec("ALTER SEQUENCE tickets_id_seq RESTART WITH 1")

	fmt.Println("   ✅ База данных очищена")
}

// resetAdminPassword сбрасывает пароль администратора
func resetAdminPassword(db *gorm.DB) {
	var admin models.User
	result := db.Where("role = ?", "Admin").First(&admin)

	if result.Error != nil {
		fmt.Println("❌ Администратор не найден в базе данных")
		return
	}

	newPassword := "admin123"
	hashedPassword, _ := bcrypt.GenerateFromPassword([]byte(newPassword), 14)

	admin.Password = string(hashedPassword)
	db.Save(&admin)

	fmt.Println("✅ Пароль администратора сброшен!")
	fmt.Printf("   Логин: %s\n", admin.Login)
	fmt.Printf("   Новый пароль: %s\n", newPassword)
}

// createAdmin создает администратора если его еще нет
func createAdmin(db *gorm.DB) *models.User {
	fmt.Println("\n👤 Создание администратора...")

	var existingAdmin models.User
	result := db.Where("role = ?", "Admin").First(&existingAdmin)

	if result.Error == nil {
		fmt.Printf("   ⚠️  Администратор уже существует: %s\n", existingAdmin.Login)
		return &existingAdmin
	}

	hashedPassword, _ := bcrypt.GenerateFromPassword([]byte("admin123"), 14)

	admin := &models.User{
		Login:    "Администратор Системы",
		Password: string(hashedPassword),
		Role:     "Admin",
	}

	if err := db.Create(admin).Error; err != nil {
		log.Fatal("❌ Failed to create admin:", err)
	}

	return admin
}

// createUsers создает пользователей с разными ролями
func createUsers(db *gorm.DB) []models.User {
	fmt.Println("\n👥 Создание пользователей...")

	users := []models.User{
		{
			Login:    "Иванов Иван Иванович",
			Password: hashPassword("user123"),
			Role:     "User",
		},
		{
			Login:    "Петров Петр Петрович",
			Password: hashPassword("user123"),
			Role:     "User",
		},
		{
			Login:    "Сидорова Анна Владимировна",
			Password: hashPassword("user123"),
			Role:     "User",
		},
		{
			Login:    "Козлов Дмитрий Александрович",
			Password: hashPassword("user123"),
			Role:     "User",
		},
		{
			Login:    "Морозова Елена Игоревна",
			Password: hashPassword("user123"),
			Role:     "User",
		},
		{
			Login:    "Технический Специалист",
			Password: hashPassword("tech123"),
			Role:     "Technician",
		},
	}

	createdUsers := make([]models.User, 0)
	for i := range users {
		if err := db.Create(&users[i]).Error; err != nil {
			log.Printf("   ⚠️  Не удалось создать пользователя %s: %v\n", users[i].Login, err)
		} else {
			createdUsers = append(createdUsers, users[i])
			fmt.Printf("   ✅ %s (%s)\n", users[i].Login, users[i].Role)
		}
	}

	return createdUsers
}

// createSoftware создает программное обеспечение
func createSoftware(db *gorm.DB) []models.Software {
	fmt.Println("\n💿 Создание программного обеспечения...")

	now := time.Now()

	software := []models.Software{
		{
			Name:           "Windows 11 Pro",
			Version:        "23H2",
			LicenseKey:     generateLicenseKey("W11PR"),
			ActivationDate: now.AddDate(-1, 0, 0),
			ExpiryDate:     now.AddDate(2, 0, 0),
		},
		{
			Name:           "Microsoft Office 2021",
			Version:        "Professional Plus",
			LicenseKey:     generateLicenseKey("OFF21"),
			ActivationDate: now.AddDate(-6, 0, 0),
			ExpiryDate:     now.AddDate(1, 6, 0),
		},
		{
			Name:           "Adobe Photoshop 2024",
			Version:        "25.0",
			LicenseKey:     generateLicenseKey("PS24"),
			ActivationDate: now.AddDate(-2, 0, 0),
			ExpiryDate:     now.AddDate(0, 6, 0),
		},
		{
			Name:           "AutoCAD 2024",
			Version:        "24.1",
			LicenseKey:     generateLicenseKey("AC24"),
			ActivationDate: now.AddDate(-3, 0, 0),
			ExpiryDate:     now.AddDate(0, 9, 0),
		},
		{
			Name:           "Kaspersky Endpoint Security",
			Version:        "12.0",
			LicenseKey:     generateLicenseKey("KES12"),
			ActivationDate: now.AddDate(0, -1, 0),
			ExpiryDate:     now.AddDate(1, 0, 0),
		},
		{
			Name:           "1C:Предприятие 8.3",
			Version:        "8.3.20",
			LicenseKey:     generateLicenseKey("1C83"),
			ActivationDate: now.AddDate(-8, 0, 0),
			ExpiryDate:     now.AddDate(0, 4, 0),
		},
		{
			Name:           "Visual Studio 2022",
			Version:        "Professional",
			LicenseKey:     generateLicenseKey("VS22P"),
			ActivationDate: now.AddDate(-4, 0, 0),
			ExpiryDate:     now.AddDate(2, 0, 0),
		},
		{
			Name:           "WinRAR",
			Version:        "6.24",
			LicenseKey:     generateLicenseKey("WR6"),
			ActivationDate: now.AddDate(-12, 0, 0),
			ExpiryDate:     now.AddDate(3, 0, 0),
		},
		{
			Name:           "Figma",
			Version:        "2024.1",
			LicenseKey:     generateLicenseKey("FIG24"),
			ActivationDate: now.AddDate(-1, 0, 0),
			ExpiryDate:     now.AddDate(1, 0, 0),
		},
		{
			Name:           "Slack",
			Version:        "4.35",
			LicenseKey:     generateLicenseKey("SLK4"),
			ActivationDate: now.AddDate(0, -3, 0),
			ExpiryDate:     now.AddDate(0, 9, 0),
		},
	}

	createdSoftware := make([]models.Software, 0)
	for i := range software {
		if err := db.Create(&software[i]).Error; err != nil {
			log.Printf("   ⚠️  Не удалось создать ПО %s: %v\n", software[i].Name, err)
		} else {
			createdSoftware = append(createdSoftware, software[i])
			fmt.Printf("   ✅ %s %s\n", software[i].Name, software[i].Version)
		}
	}

	return createdSoftware
}

// createHardware создает оборудование
func createHardware(db *gorm.DB, users []models.User) []models.Hardware {
	fmt.Println("\n🖥️  Создание оборудования...")

	hardware := []models.Hardware{
		{
			Characteristics: `{"cpu": "Intel Core i7-12700K", "ram": "32GB DDR4", "storage": "1TB NVMe SSD", "gpu": "NVIDIA RTX 4060", "os": "Windows 11 Pro", "monitor": "27\" 4K"}`,
			ServiceLife:     "5 лет",
			InventoryNumber: "PC-001-2023",
		},
		{
			Characteristics: `{"cpu": "Intel Core i5-11600K", "ram": "16GB DDR4", "storage": "512GB SSD", "gpu": "Intel UHD 750", "os": "Windows 11 Pro", "monitor": "24\" FHD"}`,
			ServiceLife:     "4 года",
			InventoryNumber: "PC-002-2023",
		},
		{
			Characteristics: `{"cpu": "AMD Ryzen 9 5900X", "ram": "64GB DDR4", "storage": "2TB NVMe SSD", "gpu": "NVIDIA RTX 4080", "os": "Windows 11 Pro", "monitor": "32\" 4K"}`,
			ServiceLife:     "5 лет",
			InventoryNumber: "WS-001-2024",
		},
		{
			Characteristics: `{"cpu": "Intel Core i3-10100", "ram": "8GB DDR4", "storage": "256GB SSD", "gpu": "Intel UHD 630", "os": "Windows 10 Pro", "monitor": "21.5\" FHD"}`,
			ServiceLife:     "3 года",
			InventoryNumber: "PC-003-2022",
		},
		{
			Characteristics: `{"cpu": "Apple M2", "ram": "16GB", "storage": "512GB SSD", "gpu": "Apple M2 GPU", "os": "macOS Sonoma", "monitor": "24\" Retina 4.5K"}`,
			ServiceLife:     "4 года",
			InventoryNumber: "MAC-001-2024",
		},
		{
			Characteristics: `{"cpu": "Intel Xeon E-2288G", "ram": "128GB ECC", "storage": "4TB RAID 10", "gpu": "NVIDIA Quadro RTX 4000", "os": "Windows Server 2022", "monitor": "Нет"}`,
			ServiceLife:     "7 лет",
			InventoryNumber: "SRV-001-2023",
		},
		{
			Characteristics: `{"cpu": "Intel Core i7-13700H", "ram": "16GB DDR5", "storage": "512GB NVMe SSD", "gpu": "Intel Iris Xe", "os": "Windows 11 Pro", "monitor": "15.6\" FHD"}`,
			ServiceLife:     "3 года",
			InventoryNumber: "LAP-001-2024",
		},
	}

	createdHardware := make([]models.Hardware, 0)
	for i := range hardware {
		// Привязываем пользователей к оборудованию
		if i < len(users) && users[i].Role == "User" {
			userID := users[i].ID
			hardware[i].UserID = &userID
		}

		if err := db.Create(&hardware[i]).Error; err != nil {
			log.Printf("   ⚠️  Не удалось создать оборудование %s: %v\n", hardware[i].InventoryNumber, err)
		} else {
			createdHardware = append(createdHardware, hardware[i])
			fmt.Printf("   ✅ %s\n", hardware[i].InventoryNumber)
		}
	}

	return createdHardware
}

// assignSoftwareToHardware привязывает ПО к оборудованию
func assignSoftwareToHardware(db *gorm.DB, hardware []models.Hardware, software []models.Software) {
	fmt.Println("\n🔗 Привязка ПО к оборудованию...")

	for i, hw := range hardware {
		var softwareToAssign []models.Software

		// Базовое ПО для всех
		if len(software) > 0 {
			softwareToAssign = append(softwareToAssign, software[0]) // Windows
		}
		if len(software) > 4 {
			softwareToAssign = append(softwareToAssign, software[4]) // Kaspersky
		}
		if len(software) > 7 {
			softwareToAssign = append(softwareToAssign, software[7]) // WinRAR
		}

		// Дополнительное ПО в зависимости от типа ПК
		switch i {
		case 0: // Мощный ПК
			if len(software) > 1 {
				softwareToAssign = append(softwareToAssign, software[1]) // Office
			}
			if len(software) > 2 {
				softwareToAssign = append(softwareToAssign, software[2]) // Photoshop
			}
		case 1: // Офисный ПК
			if len(software) > 1 {
				softwareToAssign = append(softwareToAssign, software[1]) // Office
			}
		case 2: // Рабочая станция
			if len(software) > 1 {
				softwareToAssign = append(softwareToAssign, software[1]) // Office
			}
			if len(software) > 3 {
				softwareToAssign = append(softwareToAssign, software[3]) // AutoCAD
			}
			if len(software) > 5 {
				softwareToAssign = append(softwareToAssign, software[5]) // 1C
			}
		case 4: // Mac
			if len(software) > 8 {
				softwareToAssign = append(softwareToAssign, software[8]) // Figma
			}
			if len(software) > 9 {
				softwareToAssign = append(softwareToAssign, software[9]) // Slack
			}
		}

		// Привязываем ПО
		for _, sw := range softwareToAssign {
			if err := db.Model(&hw).Association("Software").Append(&sw); err != nil {
				log.Printf("   ⚠️  Не удалось привязать %s к %s: %v\n",
					sw.Name, hw.InventoryNumber, err)
			}
		}

		fmt.Printf("   ✅ %s: %d программ\n", hw.InventoryNumber, len(softwareToAssign))
	}
}

// createTickets создает заявки
func createTickets(db *gorm.DB, users []models.User, hardware []models.Hardware) []models.Ticket {
	fmt.Println("\n📝 Создание заявок...")

	statuses := []string{"Ожидание", "В работе", "Выполнено"}
	descriptions := []string{
		"Не работает монитор, нет изображения",
		"Проблема с подключением к интернету",
		"Требуется установка дополнительного ПО",
		"Компьютер медленно работает, долго загружается",
		"Не работает принтер",
		"Забыл пароль от учетной записи Windows",
		"Требуется замена клавиатуры",
		"Проблема с лицензией AutoCAD, не запускается",
		"Перегрев ноутбука, шумит вентилятор",
		"Требуется обновление операционной системы",
		"Не открывается почтовый клиент Outlook",
		"Сбой в работе 1С:Предприятие",
	}

	tickets := make([]models.Ticket, 0)
	for i, desc := range descriptions {
		if len(hardware) == 0 || len(users) == 0 {
			break
		}

		ticket := models.Ticket{
			UserID:      users[i%len(users)].ID,
			HardwareID:  hardware[i%len(hardware)].ID,
			Description: desc,
			Status:      statuses[i%len(statuses)],
		}

		if err := db.Create(&ticket).Error; err != nil {
			log.Printf("   ⚠️  Не удалось создать заявку: %v\n", err)
		} else {
			tickets = append(tickets, ticket)
			fmt.Printf("   ✅ Заявка #%d: %s [%s]\n", ticket.ID, desc[:50]+"...", ticket.Status)
		}
	}

	return tickets
}

// createAdditionalData создает дополнительные тестовые данные
func createAdditionalData(db *gorm.DB, users []models.User, hardware []models.Hardware) {
	fmt.Println("\n📊 Создание дополнительных данных...")

	// Дополнительные пользователи
	additionalUsers := []models.User{
		{
			Login:    "Николаев Николай Николаевич",
			Password: hashPassword("user123"),
			Role:     "User",
		},
		{
			Login:    "Васильева Ольга Сергеевна",
			Password: hashPassword("user123"),
			Role:     "User",
		},
	}

	for i := range additionalUsers {
		if err := db.Create(&additionalUsers[i]).Error; err == nil {
			users = append(users, additionalUsers[i])
			fmt.Printf("   ✅ Доп. пользователь: %s\n", additionalUsers[i].Login)
		}
	}

	// Дополнительное оборудование
	additionalHardware := []models.Hardware{
		{
			Characteristics: `{"cpu": "Intel Core i5-1135G7", "ram": "16GB", "storage": "512GB SSD", "gpu": "Intel Iris Xe", "os": "Windows 11 Pro"}`,
			ServiceLife:     "3 года",
			InventoryNumber: "LAP-002-2024",
		},
		{
			Characteristics: `{"cpu": "Intel Core i7-10700", "ram": "32GB", "storage": "1TB SSD", "gpu": "Intel UHD 630", "os": "Windows 11 Pro"}`,
			ServiceLife:     "4 года",
			InventoryNumber: "AIO-001-2023",
		},
	}

	for i := range additionalHardware {
		if len(users) > len(hardware)+i {
			userID := users[len(hardware)+i].ID
			additionalHardware[i].UserID = &userID
		}
		db.Create(&additionalHardware[i])
		fmt.Printf("   ✅ Доп. оборудование: %s\n", additionalHardware[i].InventoryNumber)
	}
}

// createDemoData создает демонстрационные данные
func createDemoData(db *gorm.DB) {
	fmt.Println("\n🎯 Создание демонстрационных данных...")

	// Создаем еще одного тех. специалиста
	techUser := models.User{
		Login:    "Сергеев Сергей Сергеевич",
		Password: hashPassword("tech123"),
		Role:     "Technician",
	}
	db.Create(&techUser)
	fmt.Println("   ✅ Демо тех. специалист: Сергеев Сергей Сергеевич")

	// Создаем проблемное ПО с истекающим сроком
	now := time.Now()
	expiringSoftware := []models.Software{
		{
			Name:           "Антивирус Касперского (демо)",
			Version:        "11.0",
			LicenseKey:     "DEMO-KES-001",
			ActivationDate: now.AddDate(-1, 0, 0),
			ExpiryDate:     now.AddDate(0, 0, 7), // Истекает через неделю
		},
		{
			Name:           "TeamViewer (демо)",
			Version:        "15.0",
			LicenseKey:     "DEMO-TV-001",
			ActivationDate: now.AddDate(0, -6, 0),
			ExpiryDate:     now.AddDate(0, 0, 3), // Истекает через 3 дня
		},
	}

	for i := range expiringSoftware {
		db.Create(&expiringSoftware[i])
		fmt.Printf("   ✅ Демо ПО (истекает): %s\n", expiringSoftware[i].Name)
	}
}

// hashPassword хеширует пароль
func hashPassword(password string) string {
	hashed, _ := bcrypt.GenerateFromPassword([]byte(password), 14)
	return string(hashed)
}

// generateLicenseKey генерирует псевдо-лицензионный ключ
func generateLicenseKey(prefix string) string {
	return fmt.Sprintf("%s-%s-%s-%s-%s",
		prefix,
		randomString(5),
		randomString(5),
		randomString(5),
		randomString(5),
	)
}

// randomString генерирует случайную строку
func randomString(length int) string {
	const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	b := make([]byte, length)
	for i := range b {
		b[i] = charset[time.Now().UnixNano()%int64(len(charset))]
		time.Sleep(1)
	}
	return string(b)
}

// printSummary выводит итоговую статистику
func printSummary(db *gorm.DB) {
	var userCount, hardwareCount, softwareCount, ticketCount int64
	var adminCount, techCount, userOnlyCount int64

	db.Model(&models.User{}).Count(&userCount)
	db.Model(&models.User{}).Where("role = ?", "Admin").Count(&adminCount)
	db.Model(&models.User{}).Where("role = ?", "Technician").Count(&techCount)
	db.Model(&models.User{}).Where("role = ?", "User").Count(&userOnlyCount)
	db.Model(&models.Hardware{}).Count(&hardwareCount)
	db.Model(&models.Software{}).Count(&softwareCount)
	db.Model(&models.Ticket{}).Count(&ticketCount)

	fmt.Println("\n╔═══════════════════════════════════════╗")
	fmt.Println("║         📊 СТАТИСТИКА БАЗЫ ДАННЫХ      ║")
	fmt.Println("╠═══════════════════════════════════════╣")
	fmt.Printf("║  👤 Пользователи:        %4d        ║\n", userCount)
	fmt.Printf("║    - Администраторы:     %4d        ║\n", adminCount)
	fmt.Printf("║    - Тех. специалисты:   %4d        ║\n", techCount)
	fmt.Printf("║    - Пользователи:       %4d        ║\n", userOnlyCount)
	fmt.Printf("║  🖥️  Оборудование:       %4d        ║\n", hardwareCount)
	fmt.Printf("║  💿 ПО и лицензии:       %4d        ║\n", softwareCount)
	fmt.Printf("║  📝 Заявки:              %4d        ║\n", ticketCount)
	fmt.Println("╚═══════════════════════════════════════╝")
}

// printCredentials выводит данные для входа
func printCredentials() {
	fmt.Println("\n╔═══════════════════════════════════════════════════════════╗")
	fmt.Println("║              🔑 ДАННЫЕ ДЛЯ ВХОДА                          ║")
	fmt.Println("╠═══════════════════════════════════════════════════════════╣")
	fmt.Println("║                                                           ║")
	fmt.Println("║  👑 Администратор:                                       ║")
	fmt.Println("║     Логин: Администратор Системы                          ║")
	fmt.Println("║     Пароль: admin123                                      ║")
	fmt.Println("║                                                           ║")
	fmt.Println("║  🔧 Технический специалист:                              ║")
	fmt.Println("║     Логин: Технический Специалист                         ║")
	fmt.Println("║     Пароль: tech123                                       ║")
	fmt.Println("║                                                           ║")
	fmt.Println("║  👤 Обычные пользователи:                                ║")
	fmt.Println("║     Логин: Иванов Иван Иванович                           ║")
	fmt.Println("║     Пароль: user123                                       ║")
	fmt.Println("║     (и другие пользователи с таким же паролем)            ║")
	fmt.Println("║                                                           ║")
	fmt.Println("╚═══════════════════════════════════════════════════════════╝")

	fmt.Println("\n🚀 Для запуска приложения выполните:")
	fmt.Println("   go run cmd/main.go")
	fmt.Println()
}

// init настраивает логирование
func init() {
	log.SetFlags(log.LstdFlags | log.Lshortfile)
	log.SetOutput(os.Stdout)
}
