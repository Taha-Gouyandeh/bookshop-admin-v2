import { useEffect, useRef, useState } from 'react'
import { ReactCrop, type PercentCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { useTranslation } from 'react-i18next'
import { RotateCcw } from 'lucide-react'
import {
  acceptsImageHeader,
  withinImageLimits,
} from '@/shared/lib/image-header'
import { Dialog } from './overlays'
import { Button } from './button'

function bounds(image: HTMLImageElement, crop: PercentCrop) {
  const x = (percent: number) =>
    Math.round((image.naturalWidth * Math.min(100, Math.max(0, percent))) / 100)
  const y = (percent: number) =>
    Math.round(
      (image.naturalHeight * Math.min(100, Math.max(0, percent))) / 100,
    )
  return {
    left: x(crop.x),
    top: y(crop.y),
    width: x(crop.x + crop.width) - x(crop.x),
    height: y(crop.y + crop.height) - y(crop.y),
  }
}
function draw(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  crop: PercentCrop,
  max = Infinity,
) {
  const { left, top, width, height } = bounds(image, crop)
  const scale = Math.min(1, max / Math.max(width, height))
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx || !width || !height) throw Error()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(
    image,
    left,
    top,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  )
}
async function encode(
  image: HTMLImageElement,
  crop: PercentCrop,
  source: File,
) {
  const canvas = document.createElement('canvas')
  try {
    draw(canvas, image, crop)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, source.type, 0.96),
    )
    if (!blob || !blob.size || blob.size >= 200000000) throw Error()
    return new File([blob], 'crop.' + blob.type.split('/')[1], {
      type: blob.type,
    })
  } finally {
    canvas.width = canvas.height = 0
  }
}
const ratios = [
  ['free', 0],
  ['1:1', 1],
  ['2:3', 2 / 3],
  ['3:4', 0.75],
] as const
export default function ImageCropper({
  file,
  cancel,
  confirm,
}: {
  file: File
  cancel: () => void
  confirm: (file: File) => void
}) {
  const { t } = useTranslation()
  const [image, setImage] = useState<HTMLImageElement>()
  const [crop, setCrop] = useState<PercentCrop>()
  const [aspect, setAspect] = useState(0)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const source = useRef<HTMLImageElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let disposed = false
    let url: string | undefined
    const limit = file.type === 'image/jpeg' ? 1048576 : 30
    void file
      .slice(0, limit)
      .arrayBuffer()
      .then((header) => {
        if (disposed || !source.current) return
        if (!acceptsImageHeader(file.type, header)) {
          setError(true)
          return
        }
        url = URL.createObjectURL(file)
        source.current.src = url
      })
      .catch(() => {
        if (!disposed) setError(true)
      })
    return () => {
      disposed = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [file])
  const region = image && crop && bounds(image, crop)
  const valid = !!region?.width && !!region.height
  useEffect(() => {
    if (image && crop && valid && preview.current)
      draw(preview.current, image, crop, 240)
  }, [image, crop, valid])
  function preset(ratio: number) {
    setAspect(ratio)
    setError(false)
    if (!ratio || !image) {
      setCrop(undefined)
      return
    }
    const relative = (ratio * image.naturalHeight) / image.naturalWidth
    const width = Math.min(100, relative * 100)
    const height = Math.min(100, 100 / relative)
    setCrop({
      unit: '%',
      x: (100 - width) / 2,
      y: (100 - height) / 2,
      width,
      height,
    })
  }
  async function upload() {
    if (!image || !crop || busy) return
    setBusy(true)
    try {
      const result = await encode(image, crop, file)
      if (source.current === image) confirm(result)
    } catch {
      setError(true)
      setBusy(false)
    }
  }
  return (
    <Dialog
      open
      title={t('cropTitle')}
      className="max-h-[94dvh] w-[min(48rem,94vw)] overflow-auto p-4 sm:p-6"
      onOpenChange={(open) => {
        if (!open) cancel()
      }}
    >
      <div className="my-4 flex flex-wrap items-center gap-1">
        {ratios.map(([label, ratio]) => (
          <Button
            key={label}
            disabled={!image || busy}
            variant={aspect === ratio ? 'default' : 'ghost'}
            className="px-3"
            aria-pressed={aspect === ratio}
            onClick={() => preset(ratio)}
          >
            <bdi dir="ltr">{ratio ? label : t('free')}</bdi>
          </Button>
        ))}
        <Button
          variant="ghost"
          disabled={busy || !image}
          className="ms-auto px-2"
          onClick={() => preset(0)}
        >
          <RotateCcw />
          {t('resetCrop')}
        </Button>
      </div>
      <div
        dir="ltr"
        className="flex min-h-32 items-center justify-center overflow-hidden rounded-xl bg-muted"
      >
        <ReactCrop
          {...(aspect ? { aspect } : {})}
          {...(crop ? { crop } : {})}
          disabled={busy || !image}
          ruleOfThirds
          onChange={(_, percent) => setCrop(percent)}
          ariaLabels={{
            cropArea: t('region'),
            nwDragHandle: t('resizeNW'),
            nDragHandle: t('resizeN'),
            neDragHandle: t('resizeNE'),
            eDragHandle: t('resizeE'),
            seDragHandle: t('resizeSE'),
            sDragHandle: t('resizeS'),
            swDragHandle: t('resizeSW'),
            wDragHandle: t('resizeW'),
          }}
        >
          <img
            ref={source}
            alt={t('sourceImage')}
            style={{ maxHeight: '46dvh' }}
            onError={() => setError(true)}
            onLoad={({ currentTarget: img }) => {
              if (!withinImageLimits(img.naturalWidth, img.naturalHeight)) {
                setError(true)
                return
              }
              setImage(img)
            }}
          />
        </ReactCrop>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-destructive">
          {t('invalidImage')}
        </p>
      ) : (
        <div className="flex min-h-24 items-center gap-4 text-sm text-muted-foreground">
          {valid ? (
            <>
              <canvas
                ref={preview}
                aria-label={t('preview')}
                className="max-h-20 max-w-32 rounded"
              />
              {t('preview')}{' '}
              <bdi dir="ltr">
                {region.width} × {region.height}
              </bdi>
            </>
          ) : (
            t('cropHint')
          )}
        </div>
      )}
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={cancel}>
          {t('cancel')}
        </Button>
        <Button
          disabled={!image || busy}
          variant="outline"
          onClick={() => confirm(file)}
        >
          {t('original')}
        </Button>
        <Button disabled={!valid || busy} onClick={() => void upload()}>
          {t(busy ? 'loading' : 'cropUpload')}
        </Button>
      </div>
    </Dialog>
  )
}
