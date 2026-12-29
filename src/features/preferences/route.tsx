import { useTranslation } from 'react-i18next'
import { Check, Globe2, Monitor, Moon, Sun } from 'lucide-react'
import { themes, usePreferences } from './store'
import { Button } from '@/shared/ui/button'
import { DropdownMenu, Menu, menuItem } from '@/shared/ui/overlays'

const icons = { system: Monitor, dark: Moon, light: Sun }
export function Appearance() {
  const { t } = useTranslation()
  const { theme, locale, setTheme, setLocale } = usePreferences()
  const Icon = icons[theme]
  const next = locale === 'fa' ? 'en' : 'fa'
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        className="gap-2 px-2.5 text-foreground [&_svg]:size-[18px]"
        lang={next}
        onClick={() => setLocale(next)}
      >
        <Globe2 aria-hidden />
        {next === 'en' ? 'English' : 'فارسی'}
      </Button>
      <DropdownMenu
        trigger={
          <Button
            variant="ghost"
            aria-label={t('theme')}
            className="size-10 p-0 text-foreground [&_svg]:size-5"
          >
            <Icon />
          </Button>
        }
      >
        <Menu.RadioGroup
          value={theme}
          onValueChange={(value) => {
            const choice = themes.find((item) => item === value)
            if (choice) setTheme(choice)
          }}
        >
          {themes.map((value) => {
            const Glyph = icons[value]
            return (
              <Menu.RadioItem key={value} className={menuItem} value={value}>
                <Glyph />
                {t(value)}
                <Menu.ItemIndicator className="ms-auto text-primary">
                  <Check />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            )
          })}
        </Menu.RadioGroup>
      </DropdownMenu>
    </div>
  )
}
