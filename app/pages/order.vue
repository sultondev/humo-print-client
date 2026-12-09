<script setup lang="ts">
const { t, tm, rt, locale } = useI18n()

useSeoMeta({ title: computed(() => `${t('order.page_title')} — humoprint`) })

const { apiFetch } = useApi()
const { getVisitorId } = useFingerprint()

interface OrderForm {
  name: string
  phone: string
  product: string
  qty: string
  date: string
  note: string
  file: File | null
}

interface FormErrors {
  name?: string
  phone?: string
  product?: string
  qty?: string
}

const form = reactive<OrderForm>({
  name: '',
  phone: '',
  product: '',
  qty: '',
  date: '',
  note: '',
  file: null,
})

const errors = reactive<FormErrors>({})
const submitted = ref(false)
const pending = ref(false)
const submitError = ref<string | null>(null)
const rateLimited = ref(false)

// ── input masks ──────────────────────────────────────────────────────────────
// Phone: display "+998 90 123 45 67", send "+998901234567" (digits only)
const { el: phoneEl, unmasked: phoneUnmasked, complete: phoneComplete } = useIMask(UZ_PHONE_MASK)
watch(phoneUnmasked, v => { form.phone = v ? '+998' + v : '' })

// Qty: display digits only, send as plain number string
const { el: qtyEl, unmasked: qtyUnmasked } = useIMask({
  mask: Number,
  min: 1,
  scale: 0,
  signed: false,
  thousandsSeparator: '',
})
watch(qtyUnmasked, v => { form.qty = v })

const PRODUCT_ICONS = ['💳', '📖', '🚩', '📃', '⭐', '☕', '📦', '✨']
const PRODUCT_DESCS: Record<string, string> = {
  uz: ['Korporativ va shaxsiy', 'Buklet, jurnal, kitob', 'Tashqi reklama', 'Reklama varaqalar', 'Brendlangan stikerlar', "Brendlangan sovg'alar", 'Quti, paket, maxsus forma', 'Boshqa bosma xizmatlar'],
  ru: ['Корпоративные и личные', 'Буклет, журнал, книга', 'Наружная реклама', 'Рекламные листовки', 'Брендированные стикеры', 'Брендированные сувениры', 'Коробки, пакеты, упаковка', 'Другие услуги печати'],
  en: ['Corporate & personal', 'Booklet, magazine, book', 'Outdoor advertising', 'Promotional flyers', 'Branded stickers', 'Branded souvenirs', 'Box, bag, custom packaging', 'Other print services'],
}
const productOptions = computed(() => {
  const labels = (tm('order.product_options') as string[]).map(o => rt(o))
  const descs = PRODUCT_DESCS[locale.value] ?? PRODUCT_DESCS.en
  return labels.map((label, i) => ({ value: label, label, icon: PRODUCT_ICONS[i], desc: descs[i] }))
})

interface SidebarItem { label: string; val: string }
const SIDEBAR_ICONS = ['📞', '💬', '🕐']
const sidebarItems = computed(() => {
  return (tm('order.sidebar_items') as SidebarItem[]).map((item, i) => ({
    label: rt(item.label),
    val: rt(item.val),
    icon: SIDEBAR_ICONS[i],
  }))
})

const validate = (): boolean => {
  Object.assign(errors, { name: undefined, phone: undefined, product: undefined, qty: undefined })
  let valid = true
  if (!form.name.trim()) { errors.name = t('order.name_error'); valid = false }
  if (!phoneComplete.value) { errors.phone = t('order.phone_error'); valid = false }
  if (!form.product) { errors.product = t('order.product_error'); valid = false }
  if (!form.qty) { errors.qty = t('order.qty_error'); valid = false }
  return valid
}

const onSubmit = async () => {
  if (!validate()) return
  pending.value = true
  submitError.value = null
  try {
    const visitorId = await getVisitorId()
    const fd = new FormData()
    fd.append('name', form.name)
    fd.append('phone', form.phone)
    fd.append('productType', form.product)
    fd.append('quantity', form.qty)
    if (form.date) fd.append('requiredDate', form.date)
    if (form.note) fd.append('note', form.note)
    if (form.file) fd.append('file', form.file)
    await apiFetch('/api/v1/new-orders', {
      method: 'POST',
      headers: { 'X-Fingerprint': visitorId },
      body: fd,
      retry: 0,
    })
    submitted.value = true
  } catch (err) {
    const parsed = parseApiError(err)
    if (parsed.statusCode === 429) {
      submitError.value = t('order.error_rate_limit')
      rateLimited.value = true
      setTimeout(() => { rateLimited.value = false }, 60_000)
    } else if (parsed.statusCode === 400) {
      submitError.value = t('order.error_generic')
    } else {
      submitError.value = parsed.message
    }
  } finally {
    pending.value = false
  }
}

const onFileChange = (e: Event) => {
  const input = e.target as HTMLInputElement
  form.file = input.files?.[0] ?? null
}

// Promo code (client-side demo only)
const promoCode = ref('')
const promoStatus = ref<null | 'valid' | 'invalid'>(null)
const promoDiscount = ref(0)

const PROMO_CODES: Record<string, number> = {
  'HUMO10': 10,
  'YANGI15': 15,
  'TOSHKENT20': 20,
}

const applyPromo = () => {
  const code = promoCode.value.trim().toUpperCase()
  if (!code) { promoStatus.value = null; return }
  const discount = PROMO_CODES[code]
  if (discount) {
    promoStatus.value = 'valid'
    promoDiscount.value = discount
  } else {
    promoStatus.value = 'invalid'
    promoDiscount.value = 0
  }
}

watch(promoCode, () => { promoStatus.value = null })

const inputClass = (hasError?: string) =>
  `w-full font-sans text-[15px] text-dark bg-white rounded-[10px] outline-none transition-colors duration-200 border-[1.5px] ${
    hasError ? 'border-accent' : 'border-black/[0.12] focus:border-accent'
  }`

const inputStyle = 'padding: 14px 16px;'
</script>

<template>
  <div>
    <PageHero
      :label="t('order.label')"
      :title="t('order.page_title')"
      :subtitle="t('order.page_subtitle')"
    />

    <section class="bg-cream px-10 py-20">
      <div class="max-w-300 mx-auto grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-16 items-start">

        <!-- Form card -->
        <div class="bg-white rounded-2xl shadow-[0_4px_32px_rgba(0,0,0,0.06)]" style="padding: 48px;">
          <!-- Success state -->
          <div v-if="submitted" class="text-center py-10">
            <div class="text-[56px] mb-5">✅</div>
            <h2 class="font-outfit font-extrabold text-[32px] text-dark mb-3" style="letter-spacing: -0.02em;">
              {{ t('order.success_title') }}
            </h2>
            <p class="font-sans text-base text-muted leading-relaxed">
              {{ t('order.success_desc', { name: form.name }) }}
            </p>
          </div>

          <!-- Form -->
          <form v-else @submit.prevent="onSubmit">
            <!-- Name + Phone -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-5">
              <div>
                <label class="block font-sans font-semibold text-sm text-dark mb-1.5">
                  {{ t('order.name_label') }} <span class="text-accent">*</span>
                </label>
                <input
                  v-model="form.name"
                  :placeholder="t('order.name_placeholder')"
                  :class="inputClass(errors.name)"
                  :style="inputStyle"
                />
                <p v-if="errors.name" class="font-sans text-xs text-accent mt-1">{{ errors.name }}</p>
              </div>
              <div>
                <label class="block font-sans font-semibold text-sm text-dark mb-1.5">
                  {{ t('order.phone_label') }} <span class="text-accent">*</span>
                </label>
                <input
                  ref="phoneEl"
                  type="tel"
                  :placeholder="t('order.phone_placeholder')"
                  :class="inputClass(errors.phone)"
                  :style="inputStyle"
                />
                <p v-if="errors.phone" class="font-sans text-xs text-accent mt-1">{{ errors.phone }}</p>
              </div>
            </div>

            <!-- Product + Qty -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-5">
              <div>
                <label class="block font-sans font-semibold text-sm text-dark mb-1.5">
                  {{ t('order.product_label') }} <span class="text-accent">*</span>
                </label>
                <BaseDropdown
                  v-model="form.product"
                  :options="productOptions"
                  :placeholder="t('order.product_placeholder')"
                  :error="!!errors.product"
                />
                <p v-if="errors.product" class="font-sans text-xs text-accent mt-1">{{ errors.product }}</p>
              </div>
              <div>
                <label class="block font-sans font-semibold text-sm text-dark mb-1.5">
                  {{ t('order.qty_label') }} <span class="text-accent">*</span>
                </label>
                <input
                  ref="qtyEl"
                  type="text"
                  inputmode="numeric"
                  :placeholder="t('order.qty_placeholder')"
                  :class="inputClass(errors.qty)"
                  :style="inputStyle"
                />
                <p v-if="errors.qty" class="font-sans text-xs text-accent mt-1">{{ errors.qty }}</p>
              </div>
            </div>

            <!-- Date -->
            <div class="mb-5">
              <label class="block font-sans font-semibold text-sm text-dark mb-1.5">
                {{ t('order.date_label') }} <span class="font-normal text-muted">{{ t('order.optional') }}</span>
              </label>
              <BaseDatePicker
                v-model="form.date"
                :placeholder="t('order.date_placeholder')"
              />
            </div>

            <!-- Note -->
            <div class="mb-5">
              <label class="block font-sans font-semibold text-sm text-dark mb-1.5">
                {{ t('order.note_label') }} <span class="font-normal text-muted">{{ t('order.optional') }}</span>
              </label>
              <textarea
                v-model="form.note"
                rows="4"
                :placeholder="t('order.note_placeholder')"
                :class="inputClass()"
                :style="inputStyle + ' resize: vertical; line-height: 1.6;'"
              />
            </div>

            <!-- Promo code (coming soon) -->
            <div class="mb-5 relative">
              <!-- Overlay -->
              <div class="absolute inset-0 rounded-xl z-10 flex items-center justify-center" style="backdrop-filter: blur(3px); background: rgba(245,240,235,0.55);">
                <span class="font-mono text-[11px] tracking-[0.15em] uppercase font-semibold px-3 py-1.5 rounded-full border" style="color: #E85D26; border-color: rgba(232,93,38,0.3); background: rgba(232,93,38,0.06);">
                  {{ t('order.promo_coming_soon') }}
                </span>
              </div>
              <!-- Blurred content underneath -->
              <div class="pointer-events-none select-none">
                <label class="block font-sans font-semibold text-sm text-dark mb-1.5">
                  {{ t('order.promo_label') }} <span class="font-normal text-muted">{{ t('order.optional') }}</span>
                </label>
                <div class="flex gap-2 xl:flex-row flex-col">
                  <input
                    :placeholder="t('order.promo_placeholder')"
                    class="flex-1 font-mono text-[15px] text-dark bg-white rounded-[10px] outline-none border-[1.5px] border-black/[0.12] uppercase tracking-[0.05em]"
                    style="padding: 14px 16px;"
                    disabled
                  />
                  <button
                    type="button"
                    disabled
                    class="rounded-[10px] xl:py-0 py-4 xl:px-6 font-sans font-semibold text-sm border-none bg-black/[0.08] text-muted"
                  >
                    {{ t('order.promo_apply') }}
                  </button>
                </div>
              </div>
            </div>

            <!-- File upload (temporarily disabled) -->
            <!-- <div class="mb-8">
              <label class="block font-sans font-semibold text-sm text-dark mb-1.5">
                {{ t('order.file_label') }} <span class="font-normal text-muted">{{ t('order.optional') }}</span>
              </label>
              <label class="flex items-center gap-3 cursor-pointer border-[1.5px] border-dashed border-black/15 rounded-[10px] font-sans text-sm text-muted transition-all duration-200 hover:border-accent hover:bg-accent/[0.02]" style="padding: 14px 16px;">
                <input
                  type="file"
                  accept=".pdf,.ai,.jpg,.jpeg,.png"
                  class="hidden"
                  @change="onFileChange"
                />
                <span class="text-xl">📎</span>
                <span>{{ form.file ? form.file.name : t('order.file_placeholder') }}</span>
              </label>
            </div> -->

            <!-- Submit -->
            <p v-if="submitError" class="font-sans text-sm text-red-500">
              {{ submitError }}
            </p>
            <button
              type="submit"
              :disabled="pending || rateLimited"
              class="w-full bg-accent text-white rounded-xl font-sans font-bold text-base border-none transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed enabled:cursor-pointer enabled:hover:scale-[1.01] enabled:hover:shadow-[0_10px_28px_rgba(232,93,38,0.4)]"
              style="padding: 18px;"
            >
              {{ pending ? t('order.submitting') : t('order.submit_btn') }}
            </button>

            <div class="flex items-center gap-2 justify-center mt-4">
              <span class="text-base">🔒</span>
              <p class="font-sans text-[13px] text-muted text-center">
                {{ t('order.privacy') }}
              </p>
            </div>
          </form>
        </div>

        <!-- Sidebar -->
        <div class="flex flex-col gap-4">
          <div
            v-for="item in sidebarItems"
            :key="item.label"
            class="bg-white rounded-2xl shadow-[0_2px_12px_rgba(0,0,0,0.06)] flex items-center gap-4"
            style="padding: 24px;"
          >
            <div class="w-11 h-11 rounded-xl bg-accent/10 flex items-center justify-center text-xl flex-shrink-0">
              {{ item.icon }}
            </div>
            <div>
              <div class="font-sans text-xs text-muted mb-1">{{ item.label }}</div>
              <div class="font-outfit font-bold text-base text-dark">{{ item.val }}</div>
            </div>
          </div>

          <div class="bg-dark rounded-2xl" style="padding: 24px;">
            <div class="font-outfit font-bold text-[17px] text-white mb-2">{{ t('order.guarantee_title') }}</div>
            <p class="font-sans text-sm text-white/50 leading-relaxed">
              {{ t('order.guarantee_desc') }}
            </p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
