<!-- markdownlint-disable MD024 MD060 MD012 -->
# Smart Food API Documentation (Standard)

## Project Information

| Field | Value |
|---|---|
| Project Name | Smart Food |
| Version | v1 |
| Description | Smart Food backend API (NestJS + Prisma + Redis + Gemini AI) |
| Base URL | `http://192.168.1.240:8080/api` |
| Content-Type | `application/json` |
| Authentication | Bearer Token (JWT) |


---

## Authentication

### Bearer Token (JWT)

- Header dùng cho các endpoint yêu cầu đăng nhập:

```bash
Authorization: Bearer <accessToken>
```

### Token flow

- **Login** (`POST /auth/login`) → nhận `accessToken` + `refreshToken`
- **Refresh** (`POST /auth/refresh`) → **Bearer là refreshToken** để lấy cặp token mới
- **Logout** (`POST /auth/logout`) → **Bearer là refreshToken** để revoke

---

## Status Codes (Common)

| Status Code | Meaning |
|---:|---|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request (validation/query/body sai, UUID sai, field thừa…) |
| 401 | Unauthorized (sai token / hết hạn / sai email-password) |
| 403 | Forbidden (không có quyền với resource) |
| 404 | Not Found |
| 409 | Conflict (trùng email, đã có family, user đã thuộc family…) |
| 500 | Internal Server Error |

### Error Response (Format)

Project đang dùng NestJS exception default, thường có dạng:

```json
{
  "message": "Error message",
  "error": "Bad Request",
  "statusCode": 400
}
```

> Một số nơi `message` có thể là array (class-validator).

---

## Data Models (Audited from code)

> Các schema dưới đây được chốt theo code hiện tại (controller/service + Prisma schema).  
> Quy ước: `Date` khi trả qua JSON sẽ là **ISO string**.

### `JwtTokens`

```ts
type JwtTokens = {
  accessToken: string;
  refreshToken: string;
};
```

### `MessageResponse`

```ts
type MessageResponse = { message: string };
```

### `SuccessResponse`

```ts
type SuccessResponse = { success: true };
```

### `UserRegisterResponse`

> `auth/register` đang `select` không trả `avatarUrl`.

```ts
type UserRegisterResponse = {
  id: string; // UUID
  email: string;
  fullName: string;
  isEmailVerified: boolean;
  createdAt: string; // ISO datetime
  updatedAt: string; // ISO datetime
};
```

### `UserProfile`

```ts
type UserProfile = {
  id: string; // UUID
  email: string;
  fullName: string;
  avatarUrl: string | null;
  isEmailVerified: boolean;
  familyId: string | null; // UUID
  createdAt: string; // ISO datetime
  updatedAt: string; // ISO datetime
  family: { id: string; name: string; ownerId: string } | null;
  ownedFamily: { id: string; name: string } | null;
};
```

### `UserPublic`

```ts
type UserPublic = {
  id: string; // UUID
  email: string;
  fullName: string;
  avatarUrl: string | null;
};
```

### `Family`

```ts
type Family = {
  id: string; // UUID
  name: string;
  ownerId: string; // UUID
  owner: { id: string; email: string; fullName: string };
  members: UserPublic[];
  createdAt: string; // ISO datetime
  updatedAt: string; // ISO datetime
};
```

### `Category`

```ts
type Category = {
  id: string; // UUID
  name: string;
  iconUrl: string | null;
  defaultShelfLifeDays: number | null;
  defaultStorageLocation: 'REFRIGERATOR' | 'FREEZER' | 'PANTRY' | 'COUNTER';
};
```

### `FridgeItem`

> Trả đúng theo Prisma model `FridgeItem` (khi update/markAs không include category).

```ts
type FridgeItem = {
  id: string; // UUID
  name: string;
  quantity: number;
  unit: string;
  imageUrl: string | null;
  enteredAt: string; // ISO datetime
  expiresAt: string; // ISO datetime
  status: 'ACTIVE' | 'CONSUMED' | 'TRASHED';
  storageLocation: 'REFRIGERATOR' | 'FREEZER' | 'PANTRY' | 'COUNTER';
  categoryId: string | null; // UUID
  userId: string; // UUID
  familyId: string | null; // UUID
  receiptId: string | null; // UUID
  createdAt: string; // ISO datetime
  updatedAt: string; // ISO datetime
};
```

### `FridgeItemWithFreshness`

> `GET/list/create/update/getOne` trả thêm computed fields và (một số route) có `category` include.

```ts
type FridgeItemWithFreshness = FridgeItem & {
  category: { id: string; name: string; iconUrl: string | null } | null;
  freshness: 'FRESH' | 'EXPIRING_SOON' | 'EXPIRED';
  daysRemaining: number;
};
```

### `Paginated<T>`

```ts
type Paginated<T> = {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};
```

### `FridgeSummary`

```ts
type FridgeSummary = {
  totalActive: number;
  freshness: { fresh: number; expiring: number; expired: number };
  byLocation: Record<string, number>; // key = StorageLocation
  byCategory: Record<string, number>; // key = categoryId
};
```

### `ReceiptEnqueueResponse`

```ts
type ReceiptEnqueueResponse = {
  receiptId: string; // UUID
  status: 'PROCESSING';
  imageUrl: string;
};
```

### `ReceiptListItem`

```ts
type ReceiptListItem = {
  id: string; // UUID
  imageUrl: string;
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED';
  createdAt: string; // ISO datetime
  _count: { items: number };
};
```

### `ReceiptDetail`

```ts
type ReceiptDetail = {
  id: string; // UUID
  imageUrl: string;
  ocrRawText: string | null;
  status: 'PROCESSING' | 'COMPLETED' | 'FAILED';
  userId: string; // UUID
  createdAt: string; // ISO datetime
  items: Array<{
    id: string; // UUID
    name: string;
    quantity: number;
    unit: string;
    enteredAt: string; // ISO datetime
    expiresAt: string; // ISO datetime
    status: 'ACTIVE' | 'CONSUMED' | 'TRASHED';
  }>;
};
```

### `Notification`

```ts
type Notification = {
  id: string; // UUID
  title: string;
  body: string;
  isRead: boolean;
  type: 'EXPIRY_ALERT' | 'RECIPE_SUGGESTION' | 'FAMILY_INVITE' | 'SYSTEM';
  metadata: unknown | null; // Prisma Json
  userId: string; // UUID
  createdAt: string; // ISO datetime
};
```

### `UnreadCountResponse`

```ts
type UnreadCountResponse = { unread: number };
```

### `MarkAllAsReadResponse`

```ts
type MarkAllAsReadResponse = { markedAsRead: number };
```

### `ScanNowResponse`

```ts
type ScanNowResponse = { scanned: number; created: number };
```

### `SuggestedRecipe`

> Chốt theo `src/modules/recipe/recipe-ai.service.ts`.

```ts
type SuggestedRecipe = {
  name: string;
  description: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  cookingTimeMinutes: number;
  servings: number;
  ingredientsUsed: Array<{ fridgeItemId: string; name: string; amount: string }>;
  ingredientsToBuy: string[];
  steps: string[];
  tips?: string;
  expiringSoonUsedCount: number;
};
```

### `RecipeSuggestionResponse`

```ts
type RecipeSuggestionResponse = {
  recipes: SuggestedRecipe[];
  generatedAt: string; // ISO datetime
  fromCache: boolean;
  usedIngredientIds: string[]; // fridgeItemId[]
  message?: string;
};
```

### `RecipeExpiringSuggestionResponse`

```ts
type RecipeExpiringSuggestionResponse = RecipeSuggestionResponse & {
  mode: 'EXPIRING_SOON';
};
```

### `WasteMonthlyResponse`

```ts
type WasteMonthlyResponse = {
  period: string; // YYYY-MM
  summary: {
    trashedCount: number;
    consumedCount: number;
    totalHandled: number;
    wastePercentage: number; // e.g. 12.5
  };
  trashedByCategory: Array<{ categoryId: string | null; categoryName: string; count: number }>;
  topWastedItems: Array<{ name: string; count: number }>;
  comparedToPreviousMonth: {
    previousPeriod: string;
    trashedDiff: number;
    consumedDiff: number;
    wastePercentageDiff: number;
  };
};
```

### `WasteTrendResponse`

```ts
type WasteTrendResponse = {
  months: Array<{
    period: string; // YYYY-MM
    trashedCount: number;
    consumedCount: number;
    totalHandled: number;
    wastePercentage: number;
  }>;
};
```

---

## API Endpoints

### Auth

#### POST `/auth/register`

- **Description**: Đăng ký tài khoản.
- **Authentication**: None
- **Content-Type**: `application/json`

##### Request Body

```json
{
  "email": "user@example.com",
  "password": "12345678",
  "fullName": "Nguyen Van A",
  "avatarUrl": "https://example.com/avatar.png"
}
```

##### Request Body Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| email | string | Yes | Email hợp lệ |
| password | string | Yes | Min length = 8 |
| fullName | string | Yes |  |
| avatarUrl | string (url) | No | URL hợp lệ |

##### Success Response (201)

**Schema**: `UserRegisterResponse`

##### Error Response

- **400**: validate body (email invalid, password too short, field thừa…)
- **409**: email đã tồn tại

---

#### POST `/auth/login`

- **Description**: Đăng nhập lấy token.
- **Authentication**: None
- **Content-Type**: `application/json`

##### Request Body

```json
{
  "email": "user@example.com",
  "password": "12345678"
}
```

##### Request Body Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| email | string | Yes | Email hợp lệ |
| password | string | Yes |  |

##### Success Response (201)

**Schema**: `JwtTokens`

##### Error Response

- **400**: validate body
- **401**: email/password không đúng

---

#### POST `/auth/refresh`

- **Description**: Rotate refresh token, cấp token mới.
- **Authentication**: Refresh token (Bearer)

##### Headers

```bash
Authorization: Bearer <refreshToken>
```

##### Success Response (201)

**Schema**: `JwtTokens`

##### Error Response

- **401**: refresh token invalid/expired/revoked

---

#### POST `/auth/logout`

- **Description**: Logout (revoke refresh token).
- **Authentication**: Refresh token (Bearer)

##### Headers

```bash
Authorization: Bearer <refreshToken>
```

##### Success Response (201)

**Schema**: empty body (service returns `void`)

##### Error Response

- **401**: refresh token invalid/expired/revoked

---

### Users (JWT required)

#### GET `/users/me`

- **Description**: Lấy profile user hiện tại.
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `UserProfile`

##### Error Response

- **401**: thiếu/sai token
- **404**: user không tồn tại

---

#### PATCH `/users/me`

- **Description**: Cập nhật profile.
- **Authentication**: Bearer access token
- **Content-Type**: `application/json`

##### Request Body

```json
{
  "fullName": "New Name",
  "avatarUrl": "https://example.com/avatar.png"
}
```

##### Request Body Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| fullName | string | No |  |
| avatarUrl | string (url) | No | URL hợp lệ |

##### Success Response (200)

**Schema**: `Omit<UserProfile, "family" | "ownedFamily">`

##### Error Response

- **400**: validate body
- **401**: thiếu/sai token
- **404**: user không tồn tại

---

#### POST `/users/me/change-password`

- **Description**: Đổi mật khẩu (revoke tất cả refresh tokens, yêu cầu login lại).
- **Authentication**: Bearer access token
- **Content-Type**: `application/json`

##### Request Body

```json
{
  "currentPassword": "12345678",
  "newPassword": "newpassword123"
}
```

##### Request Body Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| currentPassword | string | Yes |  |
| newPassword | string | Yes | Min length = 8 |

##### Success Response (201)

**Schema**: `MessageResponse`

##### Error Response

- **400**: validate body
- **401**: currentPassword sai / thiếu token
- **404**: user không tồn tại

---

#### DELETE `/users/me`

- **Description**: Xoá account.
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `MessageResponse`

##### Error Response

- **401**: thiếu/sai token
- **404**: user không tồn tại

---

### Families (JWT required)

#### POST `/families`

- **Description**: Tạo nhóm gia đình mới (user sẽ là owner + member).
- **Authentication**: Bearer access token
- **Content-Type**: `application/json`

##### Request Body

```json
{ "name": "Gia đình nhỏ" }
```

##### Request Body Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| name | string | Yes | Max length = 100 |

##### Success Response (201)

**Schema**: `Family`

##### Error Response

- **400**: validate body
- **401**: thiếu/sai token
- **409**: user đã own family / đã là member family khác

---

#### GET `/families/me`

- **Description**: Lấy family hiện tại.
- **Authentication**: Bearer access token

##### Success Response (200)

Nếu có family:

**Schema**: `Family`

Nếu chưa có family:

```json
null
```

##### Error Response

- **401**: thiếu/sai token

---

#### PATCH `/families`

- **Description**: Cập nhật family (chỉ owner).
- **Authentication**: Bearer access token
- **Content-Type**: `application/json`

##### Request Body

```json
{ "name": "New Family Name" }
```

##### Request Body Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| name | string | No | Max length = 100 |

##### Success Response (200)

**Schema**: `Family`

##### Error Response

- **400**: validate body
- **401**: thiếu/sai token
- **403**: không phải owner

---

#### POST `/families/members`

- **Description**: Thêm member theo email (chỉ owner).
- **Authentication**: Bearer access token
- **Content-Type**: `application/json`

##### Request Body

```json
{ "email": "member@example.com" }
```

##### Request Body Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| email | string | Yes | Email hợp lệ |

##### Success Response (201)

**Schema**: `Family`

##### Error Response

- **400**: validate body
- **401**: thiếu/sai token
- **403**: không phải owner
- **404**: không tìm thấy user theo email
- **409**: user đã thuộc family khác

---

#### DELETE `/families/members/{memberId}`

- **Description**: Xoá member (chỉ owner, không tự xoá owner).
- **Authentication**: Bearer access token

##### Path Params

| Name | Type | Required |
|---|---|---|
| memberId | UUID | Yes |

##### Success Response (200)

**Schema**: `Family`

##### Error Response

- **400**: memberId không phải UUID hoặc cố xoá chính mình
- **401**: thiếu/sai token
- **403**: không phải owner
- **404**: member không thuộc family

---

#### POST `/families/leave`

- **Description**: Member tự rời family (owner không được rời).
- **Authentication**: Bearer access token

##### Success Response (201)

**Schema**: `MessageResponse`

##### Error Response

- **400**: không thuộc family / owner cố rời
- **401**: thiếu/sai token

---

#### DELETE `/families`

- **Description**: Xoá family (chỉ owner).
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `MessageResponse`

##### Error Response

- **401**: thiếu/sai token
- **403**: không phải owner

---

### Categories (JWT required)

#### GET `/categories`

- **Description**: Danh sách category (cho dropdown).
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `Category[]`

##### Error Response

- **401**: thiếu/sai token

---

### Fridge Items (JWT required)

#### GET `/fridge-items`

- **Description**: List + filter + sort + pagination.
- **Authentication**: Bearer access token

##### Query Params (optional)

| Name | Type | Allowed |
|---|---|---|
| status | string | `ACTIVE`, `CONSUMED`, `TRASHED` |
| freshness | string | `FRESH`, `EXPIRING_SOON`, `EXPIRED` |
| storageLocation | string | `REFRIGERATOR`, `FREEZER`, `PANTRY`, `COUNTER` |
| categoryId | UUID |  |
| search | string |  |
| scope | string | `PERSONAL`, `FAMILY`, `ALL` |
| sortBy | string | `expiresAt`, `enteredAt`, `name`, `createdAt` |
| sortOrder | string | `asc`, `desc` |
| page | int |  |
| pageSize | int |  |

##### Success Response Fields (200)

- **data**: `FridgeItemWithFreshness[]`
- **pagination**:
  - `page` (number)
  - `pageSize` (number)
  - `total` (number)
  - `totalPages` (number)

##### Success Response (200)

**Schema**: `Paginated<FridgeItemWithFreshness>`

##### Error Response

- **400**: query invalid
- **401**: thiếu/sai token

---

#### GET `/fridge-items/summary`

- **Description**: Summary cho Home screen.
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `FridgeSummary`

##### Error Response

- **401**: thiếu/sai token

---

#### GET `/fridge-items/{id}`

- **Description**: Get detail.
- **Authentication**: Bearer access token

##### Path Params

| Name | Type | Required |
|---|---|---|
| id | UUID | Yes |

##### Success Response (200)

**Schema**: `FridgeItemWithFreshness`

##### Error Response

- **400**: UUID invalid
- **401**: thiếu/sai token
- **403**: không có quyền
- **404**: item không tồn tại

---

#### POST `/fridge-items`

- **Description**: Create item thủ công.
- **Authentication**: Bearer access token
- **Content-Type**: `application/json`

##### Request Body

```json
{
  "name": "Sữa tươi",
  "quantity": 1,
  "unit": "hộp",
  "expiresAt": "2026-05-10T00:00:00.000Z",
  "enteredAt": "2026-05-07T00:00:00.000Z",
  "storageLocation": "REFRIGERATOR",
  "categoryId": "uuid",
  "imageUrl": "https://...",
  "saveToFamily": false
}
```

##### Request Body Fields

| Field | Type | Required | Notes |
|---|---|---:|---|
| name | string | Yes |  |
| quantity | number | Yes | Min = 0 |
| unit | string | Yes | VD: `kg`, `hộp`, `bó`… |
| expiresAt | string (ISO date) | Yes |  |
| enteredAt | string (ISO date) | No | Default = now |
| storageLocation | enum | No | `REFRIGERATOR` \| `FREEZER` \| `PANTRY` \| `COUNTER` (default `REFRIGERATOR`) |
| categoryId | UUID | No |  |
| imageUrl | string | No |  |
| saveToFamily | boolean | No | Nếu `true` cần user thuộc family |

##### Success Response (201)

**Schema**: `FridgeItemWithFreshness`

##### Error Response

- **400**: validate body / saveToFamily=true nhưng user chưa thuộc family
- **401**: thiếu/sai token

---

#### PATCH `/fridge-items/{id}`

- **Description**: Update item.
- **Authentication**: Bearer access token
- **Content-Type**: `application/json`

##### Request Body

```json
{ "quantity": 2 }
```

##### Request Body Fields (all optional)

| Field | Type | Required | Notes |
|---|---|---:|---|
| name | string | No |  |
| quantity | number | No | Min = 0 |
| unit | string | No |  |
| expiresAt | string (ISO date) | No |  |
| enteredAt | string (ISO date) | No |  |
| storageLocation | enum | No | `REFRIGERATOR` \| `FREEZER` \| `PANTRY` \| `COUNTER` |
| categoryId | UUID | No |  |
| imageUrl | string | No |  |
| status | enum | No | `ACTIVE` \| `CONSUMED` \| `TRASHED` |

##### Success Response (200)

**Schema**: `FridgeItemWithFreshness`

##### Error Response

- **400**: validate body / UUID invalid
- **401**: thiếu/sai token
- **403**: không có quyền
- **404**: item không tồn tại

---

#### POST `/fridge-items/{id}/consume`

- **Description**: Mark item consumed.
- **Authentication**: Bearer access token

##### Success Response (201)

**Schema**: `FridgeItem` (không kèm computed freshness / category include)

##### Error Response

- **400**: UUID invalid
- **401**: thiếu/sai token
- **403**: không có quyền
- **404**: item không tồn tại

---

#### POST `/fridge-items/{id}/trash`

- **Description**: Mark item trashed.
- **Authentication**: Bearer access token

##### Success Response (201)

**Schema**: `FridgeItem` (không kèm computed freshness / category include)

##### Error Response

- **400**: UUID invalid
- **401**: thiếu/sai token
- **403**: không có quyền
- **404**: item không tồn tại

---

#### DELETE `/fridge-items/{id}`

- **Description**: Hard delete.
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `SuccessResponse`

##### Error Response

- **400**: UUID invalid
- **401**: thiếu/sai token
- **403**: không có quyền
- **404**: item không tồn tại

---

### Receipts (JWT required)

#### POST `/receipts`

- **Description**: Upload ảnh hoá đơn, xử lý async (Gemini OCR + parse) → tạo FridgeItem.
- **Authentication**: Bearer access token
- **Content-Type**: `multipart/form-data`

##### Form Data

| Name | Type | Required |
|---|---|---|
| image | file | Yes |

##### Query Params

| Name | Type | Required |
|---|---|---|
| saveToFamily | boolean | No |

##### Success Response (201)

**Schema**: `ReceiptEnqueueResponse`

##### Error Response

- **400**: thiếu file / query sai
- **401**: thiếu/sai token

---

#### POST `/receipts/scan-food`

- **Description**: Upload ảnh chụp thực phẩm (không cần hoá đơn), xử lý async → tạo FridgeItem.
- **Authentication**: Bearer access token
- **Content-Type**: `multipart/form-data`

##### Form Data

| Name | Type | Required |
|---|---|---|
| image | file | Yes |

##### Query Params

| Name | Type | Required |
|---|---|---|
| saveToFamily | boolean | No |

##### Success Response (201)

**Schema**: `ReceiptEnqueueResponse`

##### Error Response

- **400**: thiếu file / query sai
- **401**: thiếu/sai token

---

#### GET `/receipts`

- **Description**: Danh sách receipts (mới nhất trước).
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `ReceiptListItem[]`

##### Error Response

- **401**: thiếu/sai token

---

#### GET `/receipts/{id}`

- **Description**: Receipt detail + items (polling).
- **Authentication**: Bearer access token

##### Path Params

| Name | Type | Required |
|---|---|---|
| id | UUID | Yes |

##### Success Response (200)

**Schema**: `ReceiptDetail`

##### Error Response

- **400**: UUID invalid
- **401**: thiếu/sai token
- **403**: không phải owner receipt
- **404**: receipt không tồn tại

---

### Notifications (JWT required)

#### GET `/notifications`

- **Description**: List notifications (tối đa 100).
- **Authentication**: Bearer access token

##### Query Params

| Name | Type | Required |
|---|---|---|
| unread | boolean | No |

##### Success Response (200)

**Schema**: `Notification[]` (service `take: 100`, order by newest)

##### Error Response

- **401**: thiếu/sai token

---

#### GET `/notifications/unread-count`

- **Description**: Unread count (badge).
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `UnreadCountResponse`

##### Error Response

- **401**: thiếu/sai token

---

#### PATCH `/notifications/{id}/read`

- **Description**: Mark notification read.
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `Notification`

##### Error Response

- **400**: UUID invalid
- **401**: thiếu/sai token
- **403**: notification không thuộc user

---

#### PATCH `/notifications/read-all`

- **Description**: Mark all as read.
- **Authentication**: Bearer access token

##### Success Response (200)

**Schema**: `MarkAllAsReadResponse`

##### Error Response

- **401**: thiếu/sai token

---

#### POST `/notifications/scan-now`

- **Description**: Manual trigger scan expiring items (dev).
- **Authentication**: Bearer access token

##### Success Response (201)

**Schema**: `ScanNowResponse`

##### Error Response

- **401**: thiếu/sai token

---

### Recipes (JWT required)

#### GET `/recipes/suggestions`

- **Description**: Gợi ý món từ nguyên liệu trong tủ (cache 2h).
- **Authentication**: Bearer access token
  - **Route**: `GET /api/recipes/suggestions`
  - **Note**: Response luôn có `recipes[]`. Mỗi recipe có **`steps`** (cách nấu).

##### Query Params

| Name | Type | Required |
|---|---|---|
| scope | string | No (`PERSONAL`, `FAMILY`, `ALL`) |
| refresh | boolean | No |

##### Success Response Fields (200)

- `recipes`: `SuggestedRecipe[]` (mỗi recipe có `steps: string[]` là cách nấu)
- `generatedAt`: ISO datetime string
- `fromCache`: boolean
- `usedIngredientIds`: string[] (fridgeItemId)
- `message?`: string (chỉ có khi tủ trống)

##### Success Response (200)

**Schema**: `RecipeSuggestionResponse`

##### Error Response

- **400**: query invalid
- **401**: thiếu/sai token

---

#### GET `/recipes/expiring-suggestions`

- **Description**: Gợi ý món ưu tiên nguyên liệu sắp hết hạn (cache 2h).
- **Authentication**: Bearer access token
  - **Route**: `GET /api/recipes/expiring-suggestions`
  - **Note**: `usedIngredientIds` là list item đã đưa vào Gemini; `recipes[].steps` là cách nấu.

##### Query Params

| Name | Type | Required |
|---|---|---|
| scope | string | No (`PERSONAL`, `FAMILY`, `ALL`) |
| refresh | boolean | No |

##### Success Response Fields (200)

- `recipes`: `SuggestedRecipe[]`
- `generatedAt`: ISO datetime string
- `fromCache`: boolean
- `usedIngredientIds`: string[] (fridgeItemId)
- `mode`: `"EXPIRING_SOON"`
- `message?`: string (khi không có đồ sắp hết hạn)

##### Success Response (200)

**Schema**: `RecipeExpiringSuggestionResponse`

##### Error Response

- **400**: query invalid
- **401**: thiếu/sai token

---

### Stats (JWT required)

#### GET `/stats/waste`

- **Description**: Monthly waste report + compare previous month.
- **Authentication**: Bearer access token

##### Query Params

| Name | Type | Required |
|---|---|---|
| month | string | No (`YYYY-MM`) |
| scope | string | No (`PERSONAL`, `FAMILY`, `ALL`) |

##### Success Response Fields (200)

- `period`: string (`YYYY-MM`)
- `summary`: `{ trashedCount, consumedCount, totalHandled, wastePercentage }`
- `trashedByCategory`: array `{ categoryId|null, categoryName, count }`
- `topWastedItems`: array `{ name, count }`
- `comparedToPreviousMonth`: `{ previousPeriod, trashedDiff, consumedDiff, wastePercentageDiff }`

##### Success Response (200)

**Schema**: `WasteMonthlyResponse`

##### Error Response

- **400**: query invalid
- **401**: thiếu/sai token

---

#### GET `/stats/waste/trend`

- **Description**: Waste trend last N months.
- **Authentication**: Bearer access token

##### Query Params

| Name | Type | Required |
|---|---|---|
| months | int | No (1..12) |
| scope | string | No (`PERSONAL`, `FAMILY`, `ALL`) |

##### Success Response Fields (200)

- `months`: array (length = query.months, default 6)
  - `period`: `YYYY-MM`
  - `trashedCount`: number
  - `consumedCount`: number
  - `totalHandled`: number
  - `wastePercentage`: number

##### Success Response (200)

**Schema**: `WasteTrendResponse`

##### Error Response

- **400**: query invalid
- **401**: thiếu/sai token

