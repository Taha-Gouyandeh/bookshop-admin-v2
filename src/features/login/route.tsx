import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useQuery } from '@tanstack/react-query'
import {
  Eye,
  EyeOff,
  LockKeyhole,
  Phone,
  RefreshCw,
  LoaderCircle,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Appearance } from '@/features/preferences/route'
import { login } from '@/features/auth/session'
import { fetchCaptcha, sendCode } from '@/features/auth/api'
import { normalizeError } from '@/shared/api/transport'
import { Brand } from '@/shared/ui/brand'
import { Books } from '@/shared/ui/books'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/elements'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import * as rules from './validation'

type Fields = { phone: string; password: string; otp: string; captcha: string }
function useCooldown() {
  const [seconds, setSeconds] = useState(0)
  const end = useRef(0)
  useEffect(() => {
    if (!seconds) return
    const timer = setInterval(
      () =>
        setSeconds(Math.max(0, Math.ceil((end.current - Date.now()) / 1000))),
      1000,
    )
    return () => clearInterval(timer)
  }, [seconds])
  return {
    seconds,
    start: (deadline?: number) => {
      if (!deadline) return
      end.current = deadline
      setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
    },
  }
}

export function Component() {
  const { t, i18n } = useTranslation()
  const [visible, setVisible] = useState(false)
  const [method, setMethod] = useState('password')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [challenge, setChallenge] = useState(0)
  const [broken, setBroken] = useState(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const { seconds, start } = useCooldown()
  const needsCaptcha = method === 'otp' && !sent
  const image = useQuery({
    queryKey: ['captcha', challenge],
    queryFn: ({ signal }) => fetchCaptcha(signal),
    enabled: needsCaptcha,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    networkMode: 'always',
  })
  const {
    register,
    resetField,
    clearErrors,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Fields>({
    shouldUnregister: true,
    defaultValues: { phone: '', password: '', otp: '', captcha: '' },
  })
  function newCaptcha() {
    resetField('captcha')
    setBroken(false)
    setChallenge((value) => value + 1)
  }
  function restart() {
    clearErrors()
    setError('')
    setSent(false)
    newCaptcha()
  }
  async function submit(values: Fields) {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setError('')
    try {
      const phone = rules.phone.parse(values.phone)
      if (needsCaptcha) {
        if (!image.data || image.isFetching || broken || seconds) return
        const deadline = await sendCode(
          {
            phone,
            captcha_id: image.data.id,
            captcha_text: rules.captcha.parse(values.captcha),
          },
          controller.signal,
        )
        start(deadline)
        setSent(true)
      } else {
        const password = sent ? rules.otp.parse(values.otp) : values.password
        await login(
          sent ? 'otp' : 'password',
          { phone, password },
          controller.signal,
        )
      }
    } catch (reason) {
      const failure = normalizeError(reason)
      if (failure.kind === 'cancelled') return
      if (needsCaptcha) {
        start(failure.retryAt)
        newCaptcha()
      }
      if ([400, 401, 422].includes(failure.status ?? 0)) {
        setError(
          needsCaptcha ? 'sendError' : sent ? 'invalidCode' : 'invalidLogin',
        )
      } else
        setError(
          failure.kind === 'invalidRequest' ? 'requestFailed' : failure.kind,
        )
    } finally {
      pending.current = null
    }
  }
  const wait = t('wait', { seconds: seconds.toLocaleString(i18n.language) })
  const message = Object.values(errors)[0]?.message || error
  return (
    <main className="flex min-h-dvh flex-col bg-card lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-8">
          <Brand />
          <Appearance />
        </header>
        <section className="mx-auto flex w-full max-w-[444px] flex-1 flex-col justify-center px-6 py-10 lg:pb-28">
          <h1 className="text-2xl font-bold sm:text-3xl">{t('loginTitle')}</h1>
          <p className="mt-3 mb-7 text-sm text-muted-foreground">
            {t('loginHint')}
          </p>
          <form
            method="post"
            onSubmit={(event) => void handleSubmit(submit)(event)}
            noValidate
            aria-busy={isSubmitting}
            aria-describedby="login-feedback"
          >
            <Tabs
              value={method}
              onValueChange={(value) => {
                if (pending.current) return
                setVisible(false)
                restart()
                setMethod(value)
              }}
            >
              <TabsList aria-label={t('loginHint')}>
                <TabsTrigger disabled={isSubmitting} value="password">
                  {t('password')}
                </TabsTrigger>
                <TabsTrigger disabled={isSubmitting} value="otp">
                  {t('otp')}
                </TabsTrigger>
              </TabsList>
              <div className="mt-6">
                <label className="text-sm font-medium" htmlFor="phone">
                  {t('phone')}
                </label>
                <div className="relative mt-2">
                  <Phone
                    size={17}
                    className="absolute start-4 top-4 text-muted-foreground"
                  />
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    dir="ltr"
                    className="px-11"
                    placeholder="09•• ••• ••••"
                    readOnly={sent || isSubmitting}
                    aria-invalid={!!errors.phone}
                    {...register('phone', {
                      validate: (v) =>
                        rules.phone.safeParse(v).success || 'invalidPhone',
                    })}
                  />
                </div>
              </div>
              {method === 'password' ? (
                <TabsContent value="password" className="mt-5">
                  <label className="text-sm font-medium" htmlFor="password">
                    {t('password')}
                  </label>
                  <div className="relative mt-2">
                    <LockKeyhole
                      size={17}
                      className="absolute start-4 top-4 text-muted-foreground"
                    />
                    <Input
                      className="px-11"
                      id="password"
                      autoComplete="current-password"
                      type={visible ? 'text' : 'password'}
                      readOnly={isSubmitting}
                      placeholder={t('placeholder')}
                      aria-invalid={!!errors.password}
                      {...register('password', {
                        validate: (v) =>
                          rules.password.safeParse(v).success ||
                          'invalidPassword',
                      })}
                    />
                    <Button
                      className="absolute end-1 top-1 size-10 p-0"
                      variant="ghost"
                      aria-label={t(visible ? 'hide' : 'show')}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff /> : <Eye />}
                    </Button>
                  </div>
                </TabsContent>
              ) : (
                <TabsContent value="otp" className="mt-5">
                  {sent ? (
                    <>
                      <label className="text-sm font-medium" htmlFor="otp">
                        {t('otp')}
                      </label>
                      <Input
                        id="otp"
                        className="mt-2 text-center tracking-widest"
                        dir="ltr"
                        autoComplete="one-time-code"
                        inputMode="numeric"
                        maxLength={6}
                        readOnly={isSubmitting}
                        aria-invalid={!!errors.otp}
                        {...register('otp', {
                          validate: (v) =>
                            rules.otp.safeParse(v).success || 'invalidOtp',
                        })}
                      />
                      <div className="mt-2 flex justify-between">
                        <Button
                          variant="ghost"
                          disabled={isSubmitting || seconds > 0}
                          onClick={restart}
                        >
                          {seconds ? wait : t('resend')}
                        </Button>
                        <Button
                          variant="ghost"
                          disabled={isSubmitting}
                          onClick={restart}
                        >
                          {t('changePhone')}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <>
                      <label className="text-sm font-medium" htmlFor="captcha">
                        {t('captcha')}
                      </label>
                      <div className="mt-2 flex items-center gap-2">
                        <Input
                          id="captcha"
                          autoComplete="off"
                          dir="ltr"
                          maxLength={4}
                          readOnly={isSubmitting}
                          aria-invalid={!!errors.captcha}
                          {...register('captcha', {
                            validate: (v) =>
                              rules.captcha.safeParse(v).success ||
                              'invalidCaptcha',
                          })}
                        />
                        {image.isFetching ? (
                          <LoaderCircle
                            aria-label={t('loading')}
                            className="animate-spin"
                          />
                        ) : image.data && !broken ? (
                          <img
                            className="h-12 w-32 rounded-lg bg-white object-contain"
                            src={image.data.src}
                            alt={t('captcha')}
                            onError={() => setBroken(true)}
                          />
                        ) : null}
                        <Button
                          variant="ghost"
                          disabled={image.isFetching || isSubmitting}
                          aria-label={t('reloadCaptcha')}
                          onClick={() => {
                            setError('')
                            newCaptcha()
                          }}
                        >
                          <RefreshCw />
                        </Button>
                      </div>
                      {(image.isError || broken) && (
                        <p
                          role="alert"
                          className="mt-2 text-sm text-destructive"
                        >
                          {t('captchaError')}
                        </p>
                      )}
                    </>
                  )}
                </TabsContent>
              )}
              <Button
                type="submit"
                disabled={
                  isSubmitting ||
                  (needsCaptcha &&
                    (!image.data || image.isFetching || broken || seconds > 0))
                }
                className="mt-7 h-12 w-full rounded-xl disabled:opacity-80"
              >
                {isSubmitting ? (
                  <>
                    <LoaderCircle className="animate-spin" />
                    {t('loading')}
                  </>
                ) : needsCaptcha && seconds ? (
                  wait
                ) : (
                  t(needsCaptcha ? 'send' : 'login')
                )}
              </Button>
              <p
                role="alert"
                id="login-feedback"
                className="mt-4 min-h-5 text-center text-sm text-destructive"
              >
                {message ? t(message) : ''}
              </p>
            </Tabs>
          </form>
        </section>
      </div>
      <aside className="my-5 me-5 hidden w-[48%] place-items-center rounded-3xl bg-banner lg:grid">
        <div className="w-4/5 max-w-xl">
          <Books />
        </div>
      </aside>
    </main>
  )
}
