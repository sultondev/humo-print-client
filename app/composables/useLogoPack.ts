import type { LogoPackCategory, LogoPackItem } from '~/types/api'

// Every image under app/assets/logo-pack/<category>/<file>, resolved to a URL at build time.
// Adding a file or folder there is enough — no manifest to keep in sync.
const files = import.meta.glob('../assets/logo-pack/*/*.{svg,png,webp,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const stripOrder = (s: string) => s.replace(/^\d+[-_.\s]*/, '')

const buildLocalPack = (): LogoPackCategory[] => {
  const byCategory = new Map<string, { sort: string; items: (LogoPackItem & { sort: string })[] }>()
  for (const [path, url] of Object.entries(files)) {
    const match = path.match(/logo-pack\/([^/]+)\/([^/]+)\.[a-z]+$/i)
    if (!match) continue
    const [, folder, file] = match as unknown as [string, string, string]
    const category = stripOrder(folder).toLowerCase()
    const name = stripOrder(file)
    if (!byCategory.has(category)) byCategory.set(category, { sort: folder, items: [] })
    byCategory.get(category)!.items.push({ id: `${category}/${name}`, category, name, url, sort: file })
  }
  return [...byCategory.entries()]
    .sort((a, b) => a[1].sort.localeCompare(b[1].sort))
    .map(([id, c]) => ({
      id,
      items: c.items
        .sort((a, b) => a.sort.localeCompare(b.sort))
        .map(({ sort: _sort, ...item }) => item),
    }))
}

const LOCAL_PACK = buildLocalPack()

/**
 * Ready-made logos for the /try page, grouped by category.
 * Source today: app/assets/logo-pack. When the admin panel ships, swap the body for
 * `useApiGet<LogoPackCategory[]>('/api/v1/logo-pack')` — callers keep the same shape.
 */
export const useLogoPack = () => {
  const categories = computed<LogoPackCategory[]>(() => LOCAL_PACK)
  return { categories }
}
