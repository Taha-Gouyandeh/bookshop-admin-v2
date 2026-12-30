import { it, expect, vi } from 'vitest'
import { render, fireEvent, screen } from '@testing-library/react'
import { Provider } from '@radix-ui/react-tooltip'
import i18n from '@/app/i18n'
import RichTextEditor from './rich-text-editor'

it('loads sanitized CKEditor markup and emits HTML with links and merged cells on an alignment change', () => {
  const change = vi.fn()
  const initial =
    '<p dir="rtl" onclick="alert(1)">سلام <a href="/books">کتاب</a></p><figure class="table"><table><tbody><tr><td colspan="2">Merged</td></tr><tr><td>A</td><td>B</td></tr></tbody></table></figure>'
  const view = render(
    <Provider>
      <RichTextEditor initial={initial} disabled={false} onChange={change} />
    </Provider>,
  )
  expect(screen.getByRole('textbox').textContent).toContain('سلام')
  expect(change).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: i18n.t('centerAlign') }))
  const html = change.mock.lastCall?.[0]
  expect(html).toContain('text-align: center')
  expect(html).toContain('dir="rtl"')
  expect(html).toContain('href="/books"')
  expect(html).toContain('colspan="2"')
  expect(html).not.toContain('onclick')
  view.unmount()
})
