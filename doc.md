Backend: NestJS + Prisma + Redis

backend-nestjs/
├── prisma/
│   ├── schema.prisma          # Định nghĩa cấu trúc Database (PostgreSQL)
│   ├── seed.ts                # Dữ liệu mẫu (Category, Admin user...)
│   └── migrations/            # Lưu trữ các file SQL migration
├── src/
│   ├── main.ts                # Entry point của ứng dụng NestJS
│   ├── app.module.ts          # Root module kết nối các module khác
│   │
│   ├── config/                # Cấu hình môi trường (Biến ENV)
│   │   ├── app.config.ts      # Config port, host...
│   │   ├── redis.config.ts    # Config kết nối Redis
│   │   └── auth.config.ts     # Config JWT, salt rounds...
│   │
│   ├── common/                # Các thành phần dùng chung toàn cục
│   │   ├── decorators/        # Custom decorators (VD: @CurrentUser())
│   │   ├── filters/           # Global Exception filters (Bắt lỗi chuẩn hóa output)
│   │   ├── guards/            # AuthGuards, RoleGuards (Bảo mật endpoint)
│   │   ├── interceptors/      # Logging, Transform response format
│   │   └── utils/             # Các hàm tiện ích (date, string parsers...)
│   │
│   ├── database/              # Module quản lý kết nối DB
│   │   ├── prisma.module.ts
│   │   └── prisma.service.ts  # Class extends PrismaClient để query DB
│   │
│   └── modules/               # CHỨA LOGIC NGHIỆP VỤ CHÍNH
│       ├── auth/              # Xác thực (Login/Register/JWT)
│       │   ├── auth.controller.ts
│       │   ├── auth.service.ts
│       │   ├── auth.module.ts
│       │   └── strategies/    # JWT, Refresh Token strategies
│       │
│       ├── users/             # Quản lý thông tin người dùng
│       │   ├── users.controller.ts
│       │   └── users.service.ts
│       │
│       ├── fridge/            # Quản lý kho thực phẩm trong tủ
│       │   ├── fridge.controller.ts # CRUD thực phẩm
│       │   └── fridge.service.ts
│       │
│       ├── receipt/           # Xử lý hóa đơn và OCR
│       │   ├── receipt.controller.ts # Nhận ảnh upload từ mobile
│       │   ├── receipt.service.ts    # Lưu ảnh, gọi Queue
│       │   └── receipt.processor.ts  # (Worker) Lấy Job từ Redis, gọi OCR API, bóc tách text
│       │
│       ├── notifications/     # Xử lý cảnh báo (Hết hạn, gợi ý)
│       │   ├── notifications.module.ts
│       │   ├── notifications.service.ts # Đăng ký token device
│       │   ├── notifications.cron.ts    # Cronjob: Mỗi đêm quét DB tìm đồ sắp hết hạn đẩy vào Queue
│       │   └── notifications.processor.ts # (Worker) Xử lý gửi Push Notification qua Firebase/Expo
│       │
│       └── recipes/           # Gợi ý công thức nấu ăn
│           └── recipes.service.ts
│
├── .env                       # Biến môi trường local
├── docker-compose.yml         # File dựng Redis và PostgreSQL để dev local
├── package.json
└── tsconfig.json




frontend-react-native/
├── src/
│   ├── App.tsx                # Entry point, bọc các Providers (Redux/Zustand, Theme, Navigation)
│   │
│   ├── api/                   # Lớp giao tiếp mạng dùng chung
│   │   └── axiosClient.ts     # Cấu hình Axios (BaseURL, interceptors nhét token vào header)
│   │
│   ├── assets/                # Tài nguyên tĩnh
│   │   ├── fonts/
│   │   ├── images/
│   │   └── icons/
│   │
│   ├── navigation/            # Cấu hình điều hướng (React Navigation)
│   │   ├── RootNavigator.tsx  # Quản lý luồng Auth (Chưa login) và App (Đã login)
│   │   ├── BottomTabNavigator.tsx # Thanh tab bên dưới (Home, Fridge, Scan, Profile)
│   │   └── paths.ts           # Định nghĩa tên các màn hình (tránh gõ sai string)
│   │
│   ├── store/                 # Quản lý State toàn cục (Khuyên dùng Zustand cho nhẹ)
│   │   ├── useAuthStore.ts    # Lưu state đăng nhập, token
│   │   └── useFridgeStore.ts  # Lưu state filter của tủ lạnh (để giữ trạng thái giữa các tab)
│   │
│   ├── theme/                 # Hệ thống Design System
│   │   ├── colors.ts          # Bảng màu (Tốt cho việc làm Dark/Light mode)
│   │   ├── typography.ts      # Kích cỡ font, loại font
│   │   └── spacing.ts         # Padding, margin chuẩn
│   │
│   ├── components/            # Shared/UI Components (Dùng đi dùng lại ở nhiều nơi)
│   │   ├── AppButton.tsx
│   │   ├── AppInput.tsx
│   │   ├── ScreenWrapper.tsx
│   │   └── FoodStatusBadge.tsx # Huy hiệu báo "Còn tươi", "Sắp hỏng", "Hết hạn"
│   │
│   ├── utils/                 # Các hàm Helper functions
│   │   ├── date-helpers.ts    # Tính số ngày còn lại (dùng dayjs/date-fns)
│   │   └── string-helpers.ts
│   │
│   └── features/              # CHỨA CÁC TÍNH NĂNG CHÍNH MÀ APP CÓ
│       │
│       ├── auth/              # Tính năng Đăng nhập/Đăng ký
│       │   ├── screens/       # Giao diện: LoginScreen, RegisterScreen
│       │   ├── components/    # Component nội bộ: SocialLoginButtons
│       │   └── auth.api.ts    # Các hàm gọi API liên quan auth
│       │
│       ├── inventory/         # Tính năng Quản lý tủ lạnh
│       │   ├── screens/       # FridgeDashboard, FoodDetailScreen
│       │   ├── components/    # FoodItemCard, CategoryFilterBar
│       │   ├── hooks/         # useFetchFridgeItems()
│       │   └── inventory.api.ts
│       │
│       ├── scanner/           # Tính năng Quét Hóa Đơn & Camera
│       │   ├── screens/       # CameraScreen, ReviewReceiptScreen
│       │   ├── components/    # ReceiptItemRow, ScannerOverlay
│       │   ├── hooks/         # useCameraPermission, useUploadReceipt
│       │   └── scanner.api.ts # API gửi ảnh, nhận kết quả OCR trả về
│       │
│       ├── recipes/           # Tính năng Gợi ý món ăn
│       │   ├── screens/       # RecipeListScreen, RecipeDetailScreen
│       │   └── components/    # RecipeCard
│       │
│       └── profile/           # Cài đặt người dùng & Thông báo
│           ├── screens/       # ProfileScreen, SettingsScreen
│           └── hooks/         # usePushNotificationManager (Xin quyền nhận thông báo)
│
├── babel.config.js
├── metro.config.js
├── package.json
└── tsconfig.json


// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ==========================================
// 1. NGƯỜI DÙNG & GIA ĐÌNH (SHARED FRIDGE)
// ==========================================

model User {
  id            String         @id @default(uuid())
  email         String         @unique
  passwordHash  String
  fullName      String?
  
  // Quan hệ: Một user có thể thuộc 1 gia đình (để xài chung tủ lạnh)
  familyId      String?
  family        Family?        @relation("FamilyMembers", fields: [familyId], references: [id])
  ownedFamily   Family?        @relation("FamilyOwner")

  fridgeItems   FridgeItem[]
  receipts      Receipt[]
  notifications Notification[]

  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt
}

model Family {
  id          String       @id @default(uuid())
  name        String       // VD: "Tủ lạnh nhà Trọ", "Gia đình nhỏ"
  
  ownerId     String       @unique
  owner       User         @relation("FamilyOwner", fields: [ownerId], references: [id])
  members     User[]       @relation("FamilyMembers")
  
  fridgeItems FridgeItem[]
  
  createdAt   DateTime     @default(now())
}

// ==========================================
// 2. DANH MỤC THỰC PHẨM (METADATA)
// ==========================================

model Category {
  id                   String       @id @default(uuid())
  name                 String       // VD: "Thịt cá", "Rau củ", "Đồ khô"
  iconUrl              String?      // Icon mặc định (Hiển thị nếu user không tự chụp ảnh)
  defaultShelfLifeDays Int?         // Số ngày hết hạn mặc định (để tự động điền khi scan hóa đơn)
  
  items                FridgeItem[]
}

// ==========================================
// 3. QUẢN LÝ THỰC PHẨM TRONG TỦ (CORE)
// ==========================================

model FridgeItem {
  id          String     @id @default(uuid())
  name        String     // VD: "Thịt ba chỉ", "Sữa tươi TH"
  quantity    Float
  unit        String     // VD: "kg", "hộp", "bó"
  
  // ẢNH SẢN PHẨM: Cho phép user tự upload ảnh thực tế
  imageUrl    String?    // Link ảnh trên S3/Cloudinary. Nếu null, Frontend sẽ dùng Category.iconUrl
  
  enteredAt   DateTime   @default(now()) // Ngày cho vào tủ
  expireAt    DateTime   // Ngày hết hạn
  status      ItemStatus @default(FRESH)
  
  // Phân loại
  categoryId  String?
  category    Category?  @relation(fields: [categoryId], references: [id])
  
  // Phân quyền: Của ai? Nằm trong tủ cá nhân hay tủ chung?
  userId      String
  user        User       @relation(fields: [userId], references: [id])
  familyId    String?
  family      Family?    @relation(fields: [familyId], references: [id])

  // Nguồn gốc: Quét từ hóa đơn nào? (Null nếu nhập bằng tay)
  receiptId   String?
  receipt     Receipt?   @relation(fields: [receiptId], references: [id])

  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt
}

enum ItemStatus {
  FRESH           // Còn tươi
  EXPIRING_SOON   // Sắp hết hạn (Cần gửi Notification)
  EXPIRED         // Đã hết hạn
  CONSUMED        // Đã ăn hết (Phục vụ thống kê & lên danh sách đi chợ)
  TRASHED         // Bị hỏng/vứt bỏ (Phục vụ thống kê lãng phí)
}

// ==========================================
// 4. HÓA ĐƠN & NHẬN DIỆN VĂN BẢN (OCR)
// ==========================================

model Receipt {
  id          String       @id @default(uuid())
  imageUrl    String       // Link ảnh hóa đơn lưu trên AWS S3 / Cloudinary
  ocrRawText  String?      @db.Text // Dữ liệu thô (Raw text) lấy về từ Google Vision/AWS Textract
  status      ScanStatus   @default(PROCESSING)
  
  // Các món đồ được tự động thêm vào tủ từ hóa đơn này
  items       FridgeItem[] 
  
  userId      String
  user        User         @relation(fields: [userId], references: [id])
  
  createdAt   DateTime     @default(now())
}

enum ScanStatus {
  PROCESSING  // Queue Worker đang xử lý bóc tách text
  COMPLETED   // Đã bóc tách và thêm đồ vào tủ thành công
  FAILED      // Ảnh mờ, rách, AI không đọc được
}

// ==========================================
// 5. THÔNG BÁO CẢNH BÁO
// ==========================================

model Notification {
  id        String   @id @default(uuid())
  title     String
  body      String
  isRead    Boolean  @default(false)
  type      String   // VD: "EXPIRY_ALERT", "RECIPE_SUGGESTION", "SYSTEM"
  
  userId    String
  user      User     @relation(fields: [userId], references: [id])
  
  createdAt DateTime @default(now())
}