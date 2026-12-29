import DOMPurify from 'dompurify'

export function safeLink(href: string) {
  if (!href.trim() || /[\\]/.test(href) || href.startsWith('//')) return false
  try {
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(
      new URL(href, 'https://example.org/').protocol,
    )
  } catch {
    return false
  }
}
export function cleanHtml(input: string) {
  const fragment = DOMPurify.sanitize(input, {
    RETURN_DOM_FRAGMENT: true,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    ALLOWED_TAGS:
      'p br h1 h2 h3 h4 h5 h6 strong b em i u s del strike blockquote a ul ol li pre code hr table tbody thead tfoot tr td th colgroup col caption figure figcaption span div sub sup mark'.split(
        ' ',
      ),
    ALLOWED_ATTR: [
      'href',
      'dir',
      'style',
      'colspan',
      'rowspan',
      'start',
      'title',
      'lang',
    ],
  })
  if (!fragment) return ''
  for (const node of fragment.querySelectorAll<HTMLElement>('*')) {
    const href = node.getAttribute('href')
    if (href !== null && !safeLink(href)) node.removeAttribute('href')
    const align = node
      .getAttribute('style')
      ?.split(';')
      .map((rule) =>
        /^\s*text-align\s*:\s*(center|left|right|justify|start|end)\s*$/i
          .exec(rule)?.[1]
          ?.toLowerCase(),
      )
      .filter(Boolean)
      .at(-1)
    node.removeAttribute('style')
    if (align) node.style.textAlign = align
    for (const attr of ['rowspan', 'colspan'])
      if (
        node.hasAttribute(attr) &&
        !/^([1-9]\d?|100)$/.test(node.getAttribute(attr)!)
      )
        node.removeAttribute(attr)
  }
  const container = document.createElement('div')
  container.append(fragment)
  return container.innerHTML
}
