import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const themes = ['system', 'light', 'dark'] as const
type Theme = (typeof themes)[number]
type Locale = 'fa' | 'en'
interface Preferences {
  folded: string[]
  setFolded: (folded: string[]) => void
  collapsed: boolean
  toggleSidebar: () => void
  locale: Locale
  theme: Theme
  setLocale: (locale: Locale) => void
  setTheme: (theme: Theme) => void
}
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      locale: 'fa',
      folded: [],
      setFolded: (folded) => set({ folded }),
      collapsed: false,
      toggleSidebar: () => set((state) => ({ collapsed: !state.collapsed })),
      theme: 'system',
      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
    }),
    {
      name: 'bookshop.preferences',
      merge: (saved, current) => {
        if (!saved || typeof saved !== 'object') return current
        return {
          ...current,
          folded:
            'folded' in saved && Array.isArray(saved.folded)
              ? saved.folded.filter((item) => typeof item === 'string')
              : [],
          collapsed: 'collapsed' in saved && saved.collapsed === true,
          locale: 'locale' in saved && saved.locale === 'en' ? 'en' : 'fa',
          theme:
            themes.find((value) => 'theme' in saved && value === saved.theme) ??
            'system',
        }
      },
    },
  ),
)

export function applyPreferences(
  { locale, theme }: Preferences,
  systemDark: boolean,
) {
  const root = document.documentElement
  root.lang = locale
  root.dir = locale === 'fa' ? 'rtl' : 'ltr'
  root.classList.toggle(
    'dark',
    theme === 'dark' || (theme === 'system' && systemDark),
  )
}
