import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CloudUpload, RefreshCw, X } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { Loading, toast } from '@/shared/ui/elements'
import { WriteError } from '@/shared/ui/admin'
import { type Media, products } from './api'
import { Cover } from './common'
const ImageCropper = lazy(() => import('@/shared/ui/image-cropper'))
const types = ['image/jpeg', 'image/png', 'image/webp']
type Job = { source: File; index: number; ready?: File }
export function ProductMediaUploader({
  items,
  onChange,
  onBusy,
}: {
  items: Media[]
  onChange: (items: Media[]) => void
  onBusy: (busy: boolean) => void
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const replacement = useRef<number>(-1)
  const [queue, setQueue] = useState<Job[]>([])
  const [error, setError] = useState<unknown>()
  const [percent, setPercent] = useState(0)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  const current = queue[0]
  function add(files: FileList, index = -1) {
    if (current || !files.length) return
    const selected = Array.from(files)
    if (selected.length > (index === -1 ? 4 - items.length : 1)) {
      toast.error(t('imageCount'))
      return
    }
    if (
      selected.some(
        (f) => !types.includes(f.type) || !f.size || f.size >= 200000000,
      )
    ) {
      toast.error(t('invalidImage'))
      return
    }
    if (
      new Set(selected.map((f) => [f.name, f.lastModified, f.size].join('/')))
        .size !== selected.length
    ) {
      toast.error(t('duplicateFile'))
      return
    }
    onBusy(true)
    setQueue(selected.map((source) => ({ source, index })))
  }
  function choose(index = -1) {
    replacement.current = index
    input.current!.multiple = index === -1
    input.current!.click()
  }
  function next() {
    controller.current?.abort()
    controller.current = null
    setError(undefined)
    setPercent(0)
    setQueue(queue.slice(1))
    onBusy(queue.length > 1)
  }
  async function upload(file: File) {
    if (!current || controller.current) return
    const request = new AbortController()
    controller.current = request
    setQueue([{ ...current, ready: file }, ...queue.slice(1)])
    setPercent(0)
    setError(undefined)
    try {
      const media = await products.upload(file, request.signal, (n) => {
        if (!request.signal.aborted) setPercent(n)
      })
      if (request.signal.aborted) return
      if (items.some((m, i) => m.id === media.id && i !== current.index)) {
        toast.error(t('duplicateFile'))
        next()
        return
      }
      const updated = items.slice()
      updated[current.index === -1 ? items.length : current.index] = media
      onChange(updated)
      toast.success(t('uploaded'))
      next()
    } catch (err) {
      if (!request.signal.aborted) {
        controller.current = null
        setError(err)
      }
    }
  }
  return (
    <div
      className="space-y-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        add(e.dataTransfer.files)
      }}
    >
      <input
        hidden
        type="file"
        accept={types.join(',')}
        multiple
        ref={input}
        onChange={(e) => {
          if (e.target.files) add(e.target.files, replacement.current)
          e.target.value = ''
        }}
      />
      {items.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {items.map((item, index) => (
            <div
              key={item.id}
              className="relative rounded-xl border bg-muted/40 p-2"
            >
              <Cover item={item} className="h-28 w-20" />
              <div className="mt-2 flex justify-between">
                <Button
                  variant="outline"
                  aria-label={t('replaceImage', { n: index + 1 })}
                  disabled={!!current}
                  className="size-8 p-0"
                  onClick={() => choose(index)}
                >
                  <RefreshCw />
                </Button>
                <Button
                  variant="outline"
                  aria-label={t('removeImage', { n: index + 1 })}
                  disabled={!!current}
                  className="size-8 p-0 text-destructive"
                  onClick={() => onChange(items.filter((_, i) => i !== index))}
                >
                  <X />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {current ? (
        current.ready ? (
          <div className="space-y-2 rounded-xl border p-3 text-sm">
            <p className="truncate">{current.source.name}</p>
            {error ? (
              <>
                <WriteError error={error} />
                <Button onClick={() => void upload(current.ready!)}>
                  {t('retry')}
                </Button>
              </>
            ) : (
              <progress
                className="w-full accent-primary"
                aria-label={t('uploading')}
                max="100"
                value={percent}
              />
            )}
            <Button variant="ghost" onClick={next}>
              {t('cancel')}
            </Button>
          </div>
        ) : (
          <Suspense fallback={<Loading />}>
            <ImageCropper
              key={queue.length}
              file={current.source}
              confirm={(file) => void upload(file)}
              cancel={next}
            />
          </Suspense>
        )
      ) : (
        items.length < 4 && (
          <button
            type="button"
            className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-input bg-background/60 p-5 text-sm transition hover:border-primary hover:bg-accent"
            onClick={() => choose()}
          >
            <CloudUpload className="text-primary" />
            <span className="font-medium">{t('addImages')}</span>
            <span className="text-xs text-muted-foreground">
              {t('imageHint')}
            </span>
          </button>
        )
      )}
    </div>
  )
}
