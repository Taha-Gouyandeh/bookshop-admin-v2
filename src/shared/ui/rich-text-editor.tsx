import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { TableKit } from '@tiptap/extension-table'
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading1,
  Heading2,
  Heading3,
  Pilcrow,
  List,
  ListOrdered,
  Quote,
  AlignLeft,
  AlignRight,
  AlignCenter,
  AlignJustify,
  Link,
  Unlink,
  Undo2,
  Redo2,
  RemoveFormatting,
  Table,
  IndentIncrease,
  IndentDecrease,
  ArrowRightFromLine,
  ArrowLeftFromLine,
  Columns2,
  Rows2,
  TableCellsMerge,
  TableCellsSplit,
  Table2,
  type LucideIcon,
} from 'lucide-react'
import { cleanHtml, safeLink } from '@/shared/lib/html'
import { Button } from './button'
import { Input, Loading } from './elements'
import { Dialog, Tooltip } from './overlays'
import './prose.css'

export default function RichTextEditor({
  initial,
  onChange,
  disabled,
}: {
  initial: string
  onChange: (html: string) => void
  disabled: boolean
}) {
  const { t } = useTranslation()
  const [link, setLink] = useState<string>()
  const content = useMemo(() => cleanHtml(initial), [initial])
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        link: { openOnClick: false, autolink: false, isAllowedUri: safeLink },
      }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TableKit,
    ],
    content,
    textDirection: 'auto',
    shouldRerenderOnTransaction: true,
    editorProps: {
      transformPastedHTML: cleanHtml,
      attributes: {
        class: 'book-prose min-h-56 p-5 outline-none',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': t('description'),
      },
    },
    onUpdate: ({ editor }) =>
      onChange(editor.isEmpty ? '' : cleanHtml(editor.getHTML())),
  })
  if (!editor) return <Loading />
  const chain = () => editor.chain().focus()
  const controls: [string, LucideIcon, () => unknown, boolean?, boolean?][] = [
    [
      'paragraph',
      Pilcrow,
      () => chain().setParagraph().run(),
      editor.isActive('paragraph'),
    ],
    [
      'heading1',
      Heading1,
      () => chain().toggleHeading({ level: 1 }).run(),
      editor.isActive('heading', { level: 1 }),
    ],
    [
      'heading2',
      Heading2,
      () => chain().toggleHeading({ level: 2 }).run(),
      editor.isActive('heading', { level: 2 }),
    ],
    [
      'heading3',
      Heading3,
      () => chain().toggleHeading({ level: 3 }).run(),
      editor.isActive('heading', { level: 3 }),
    ],
    ['bold', Bold, () => chain().toggleBold().run(), editor.isActive('bold')],
    [
      'italic',
      Italic,
      () => chain().toggleItalic().run(),
      editor.isActive('italic'),
    ],
    [
      'underline',
      Underline,
      () => chain().toggleUnderline().run(),
      editor.isActive('underline'),
    ],
    [
      'strike',
      Strikethrough,
      () => chain().toggleStrike().run(),
      editor.isActive('strike'),
    ],
    [
      'bullet',
      List,
      () => chain().toggleBulletList().run(),
      editor.isActive('bulletList'),
    ],
    [
      'ordered',
      ListOrdered,
      () => chain().toggleOrderedList().run(),
      editor.isActive('orderedList'),
    ],
    [
      'indent',
      IndentIncrease,
      () => chain().sinkListItem('listItem').run(),
      false,
      !editor.can().sinkListItem('listItem'),
    ],
    [
      'outdent',
      IndentDecrease,
      () => chain().liftListItem('listItem').run(),
      false,
      !editor.can().liftListItem('listItem'),
    ],
    [
      'quote',
      Quote,
      () => chain().toggleBlockquote().run(),
      editor.isActive('blockquote'),
    ],
    [
      'leftAlign',
      AlignLeft,
      () => chain().setTextAlign('left').run(),
      editor.isActive({ textAlign: 'left' }),
    ],
    [
      'centerAlign',
      AlignCenter,
      () => chain().setTextAlign('center').run(),
      editor.isActive({ textAlign: 'center' }),
    ],
    [
      'rightAlign',
      AlignRight,
      () => chain().setTextAlign('right').run(),
      editor.isActive({ textAlign: 'right' }),
    ],
    [
      'justify',
      AlignJustify,
      () => chain().setTextAlign('justify').run(),
      editor.isActive({ textAlign: 'justify' }),
    ],
    [
      'rtlText',
      ArrowLeftFromLine,
      () => chain().setTextDirection('rtl').run(),
      editor.isActive({ dir: 'rtl' }),
    ],
    [
      'ltrText',
      ArrowRightFromLine,
      () => chain().setTextDirection('ltr').run(),
      editor.isActive({ dir: 'ltr' }),
    ],
    [
      'linkText',
      Link,
      () => setLink(String(editor.getAttributes('link').href ?? '')),
      editor.isActive('link'),
    ],
    [
      'unlink',
      Unlink,
      () => chain().extendMarkRange('link').unsetLink().run(),
      false,
      !editor.isActive('link'),
    ],
    ['table', Table, () => chain().insertTable({ rows: 3, cols: 3 }).run()],
    [
      'clearFormat',
      RemoveFormatting,
      () =>
        chain()
          .unsetAllMarks()
          .clearNodes()
          .unsetTextAlign()
          .unsetTextDirection()
          .run(),
    ],
    ['undo', Undo2, () => chain().undo().run(), false, !editor.can().undo()],
    ['redo', Redo2, () => chain().redo().run(), false, !editor.can().redo()],
  ]
  if (editor.isActive('table'))
    controls.push(
      ['addRow', Rows2, () => chain().addRowAfter().run()],
      ['addColumn', Columns2, () => chain().addColumnAfter().run()],
      ['merge', TableCellsMerge, () => chain().mergeCells().run()],
      ['splitCell', TableCellsSplit, () => chain().splitCell().run()],
      ['deleteTable', Table2, () => chain().deleteTable().run()],
    )
  function apply() {
    if (!link || !safeLink(link)) return
    const command = chain().extendMarkRange('link')
    if (editor!.state.selection.empty && !editor!.isActive('link'))
      command
        .insertContent({
          type: 'text',
          text: link,
          marks: [{ type: 'link', attrs: { href: link } }],
        })
        .run()
    else command.setLink({ href: link }).run()
    setLink(undefined)
  }
  return (
    <div
      inert={disabled}
      className="overflow-hidden rounded-xl border focus-within:border-ring"
    >
      <div
        role="group"
        aria-label={t('formatting')}
        className="flex flex-wrap gap-0.5 border-b bg-muted/50 p-2"
      >
        {controls.map(([key, Icon, run, active, off]) => (
          <Tooltip key={key} label={t(key)}>
            <Button
              variant="ghost"
              className="size-8 p-0 aria-pressed:bg-primary/15 aria-pressed:text-primary"
              aria-label={t(key)}
              aria-pressed={active}
              disabled={!!off}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => run()}
            >
              <Icon />
            </Button>
          </Tooltip>
        ))}
      </div>
      <EditorContent editor={editor} />
      {link !== undefined && (
        <Dialog
          title={t('linkText')}
          open
          onOpenChange={() => setLink(undefined)}
        >
          <Input
            dir="ltr"
            className="my-4"
            aria-label={t('linkText')}
            value={link}
            onChange={(e) => setLink(e.target.value.trim())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                apply()
              }
            }}
          />
          {link && !safeLink(link) && <p role="alert">{t('unsafeLink')}</p>}
          <Button disabled={!safeLink(link)} onClick={apply}>
            {t('confirm')}
          </Button>
        </Dialog>
      )}
    </div>
  )
}
