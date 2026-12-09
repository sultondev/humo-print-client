import IMask from 'imask'

export function useIMask(options: IMask.AnyMaskedOptions) {
  const el = ref<HTMLInputElement | null>(null)
  const unmasked = ref('')
  const complete = ref(false)
  let mask: IMask.InputMask<IMask.AnyMaskedOptions> | null = null

  onMounted(() => {
    if (!el.value) return
    mask = IMask(el.value, options)
    mask.on('accept', () => {
      unmasked.value = mask!.unmaskedValue
      complete.value = (mask!.masked as IMask.MaskedPattern).isComplete ?? true
    })
  })

  onUnmounted(() => mask?.destroy())

  return { el, unmasked, complete }
}

/**
 * Uzbek phone mask: displays "+998 90 123 45 67"; `unmasked` = the 9 subscriber digits.
 *
 * IMask matches typed characters against fixed mask characters, so typing "90…" into an
 * empty field would consume the "9" as the "9" of "+998" and drop it. `prepare` inserts the
 * country code first whenever input starts in an empty field, so the first digit is kept.
 */
export const UZ_PHONE_MASK = {
  mask: '+998 00 000 00 00',
  prepare: (str: string, masked: IMask.MaskedPattern) => {
    if (masked.value !== '' || str === '' || str.startsWith('+')) return str
    if (str.startsWith('998') && str.replace(/\D/g, '').length > 9) return '+' + str
    return '+998' + str
  },
} as IMask.MaskedPatternOptions
