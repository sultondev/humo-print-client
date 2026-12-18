// ─── Environments ─────────────────────────────────────────────────────────────

export type AppEnv = 'development' | 'staging' | 'production'

// ─── Error shapes (mirrors the NestJS backend) ────────────────────────────────

export interface ApiError {
  statusCode: number
  message: string
  errors?: Record<string, string[]>   // present on 422 validation failures
}

// ─── Generic wrappers ─────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
}

// ─── Domain: Orders ───────────────────────────────────────────────────────────

export type ProductType =
  | 'Business Card'
  | 'Catalogue'
  | 'Banner'
  | 'Flyer'
  | 'Sticker'
  | 'Mug / Souvenir'
  | 'Packaging'
  | 'Other'

export type OrderStatus = 'new' | 'in_progress' | 'done' | 'cancelled'

export interface OrderResponse {
  id: string
  name: string
  phone: string
  productType: ProductType
  quantity: number
  requiredDate: string | null
  note: string | null
  fileUrl: string | null
  status: OrderStatus
  createdAt: string
  updatedAt: string
}

export interface CreateOrderBody {
  name: string
  phone: string
  productType: ProductType
  quantity: number
  requiredDate?: string
  note?: string
}

// ─── Domain: Contacts ─────────────────────────────────────────────────────────

export interface ContactResponse {
  id: string
  name: string
  phone: string
  message: string
  isRead: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateContactBody {
  name: string
  phone: string
  message: string
}

// ─── Domain: Logo pack (ready-made logos on /try) ─────────────────────────────
// Today built from app/assets/logo-pack; later served by GET /api/v1/logo-pack (admin-managed).

export interface LogoPackItem {
  id: string          // stable id, e.g. "business/peak"
  category: string    // category id
  name: string
  url: string
}

export interface LogoPackCategory {
  id: string          // e.g. "business" — label via i18n try.pack_categories.<id>, or `name`
  name?: Partial<Record<'uz' | 'ru' | 'en', string>>
  items: LogoPackItem[]
}
