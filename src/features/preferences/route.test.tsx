import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import '@/app/i18n'
import { Appearance } from './route'
import { usePreferences } from './store'
import { details, sections } from '@/app/navigation'

afterEach(() => {
  cleanup()
  usePreferences.setState(usePreferences.getInitialState())
})
it('starts with Persian and system theme and updates client preferences', () => {
  render(<Appearance />)
  expect(usePreferences.getState()).toMatchObject({
    locale: 'fa',
    theme: 'system',
    collapsed: false,
  })
  fireEvent.click(screen.getByRole('button', { name: 'English' }))
  expect(usePreferences.getState().locale).toBe('en')
})
it('retains the compact sidebar across hydration', async () => {
  usePreferences.getState().toggleSidebar()
  await usePreferences.persist.rehydrate()
  expect(usePreferences.getState().collapsed).toBe(true)
})
it('keeps seven supported destinations and excludes unfinished content and payments', () => {
  expect(sections.map((item) => item.path)).toEqual([
    '/product',
    '/category',
    '/publisher',
    '/pricing',
    '/user',
    '/admin',
    '/roles',
  ])
  expect(new Set([...sections, ...details].map((item) => item.path)).size).toBe(
    21,
  )
})
