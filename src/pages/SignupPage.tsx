import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { parseApiError } from '../api/errors'
import Alert from '../components/Alert'
import Avatar from '../components/Avatar'
import Button from '../components/Button'
import Checkbox from '../components/Checkbox'
import LoadingScreen from '../components/LoadingScreen'
import PasswordField from '../components/PasswordField'
import TextField from '../components/TextField'
import AuthPageLayout from '../features/auth/AuthPageLayout'
import GoogleSignIn from '../features/auth/GoogleSignIn'
import { signupSchema, type SignupFormValues } from '../features/auth/signupSchema'
import inviteStyles from '../features/invites/Invites.module.css'
import { useInvite } from '../features/invites/useInvite'
import { useAuth } from '../hooks/useAuth'
import type { RedirectState } from '../routes/redirect'
import { APP_NAME } from '../utils/constants'

/** Backend fields we can show an error under. Anything else goes in the alert. */
const FORM_FIELDS = ['full_name', 'username', 'email', 'password', 'password_confirm'] as const
type FormField = (typeof FORM_FIELDS)[number]

const EMPTY_FORM: SignupFormValues = {
  full_name: '',
  username: '',
  email: '',
  password: '',
  password_confirm: '',
  terms: false,
}

/**
 * Sign-up page (`/signup`). Checks the form in the browser first, then sends it to
 * `POST /api/auth/register/`. On success the user is logged in and sent to onboarding
 * (`/welcome`). Google: a new account goes to onboarding, an existing one home.
 *
 * Opened from an invite link (`/signup?invite=<code>`): shows "Sam invited you"
 * and sends the code with the new account (email form and Google), so the new
 * user gets a friend request from Sam. A wrong code is ignored by the backend.
 *
 * Accessibility: every field has a visible label and the right `autoComplete`;
 * errors appear under their field and focus jumps to the first one; problems for
 * the whole form are announced in an alert.
 */
export default function SignupPage() {
  const { register: createAccount, status } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inviteCode = searchParams.get('invite')?.trim() || undefined
  const invite = useInvite(inviteCode ?? null)
  const inviter = invite?.status === 'ready' ? invite.invite.inviter : null
  // "Log in" goes back to the invite afterwards, to accept it there.
  const loginState: RedirectState | undefined = inviteCode
    ? { from: { pathname: `/invite/${encodeURIComponent(inviteCode)}`, search: '', hash: '' } }
    : undefined
  const [formError, setFormError] = useState<string | null>(null)
  // True once this page starts signing someone in: it then decides where to go
  // (onboarding), instead of the "already logged in → home" rule below.
  const [signingIn, setSigningIn] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: EMPTY_FORM,
  })

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null)
    setSigningIn(true)
    try {
      await createAccount({
        full_name: values.full_name,
        username: values.username,
        email: values.email,
        password: values.password,
        password_confirm: values.password_confirm,
        ...(inviteCode ? { invite_code: inviteCode } : {}),
      })
      navigate('/welcome', { replace: true }) // first time: onboarding
    } catch (error) {
      setSigningIn(false)
      const { fields, message } = parseApiError(error)
      const fieldErrors = Object.entries(fields).filter(([name]) =>
        FORM_FIELDS.includes(name as FormField),
      )
      fieldErrors.forEach(([name, text], index) =>
        setError(name as FormField, { message: text }, { shouldFocus: index === 0 }),
      )
      const otherErrors = Object.entries(fields)
        .filter(([name]) => !FORM_FIELDS.includes(name as FormField))
        .map(([, text]) => text)
      setFormError(message ?? otherErrors[0] ?? null)
    }
  })

  // Still checking a saved login, or already logged in? Nothing to do here yet.
  if (status === 'loading') return <LoadingScreen />
  if (status === 'authenticated' && !signingIn) return <Navigate to="/" replace />

  return (
    <AuthPageLayout
      title="Create your account"
      subtitle="Start your streak today."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" state={loginState}>
            Log in
          </Link>
        </>
      }
    >
      <title>{`Sign up | ${APP_NAME}`}</title>

      {inviter && (
        <div className={inviteStyles.invitedBy}>
          <Avatar user={inviter} size={40} />
          <p>
            <strong>{inviter.full_name}</strong> invited you. Once you've signed up, you'll find
            their friend request on the Friends page.
          </p>
        </div>
      )}

      {formError && <Alert>{formError}</Alert>}

      <GoogleSignIn
        inviteCode={inviteCode}
        onStart={() => setSigningIn(true)}
        onSignedIn={(created) => navigate(created ? '/welcome' : '/', { replace: true })}
        onError={(message) => {
          setSigningIn(false)
          setFormError(message)
        }}
      />

      <form onSubmit={onSubmit} noValidate>
        <TextField
          label="Full name"
          autoComplete="name"
          error={errors.full_name?.message}
          {...register('full_name')}
        />
        <TextField
          label="Username"
          prefix="@"
          hint="3-30 characters: letters, numbers and _"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.username?.message}
          {...register('username')}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          hint="At least 8 characters"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label="Confirm password"
          autoComplete="new-password"
          error={errors.password_confirm?.message}
          {...register('password_confirm')}
        />
        <Checkbox
          label="I agree to the Terms and Privacy Policy"
          error={errors.terms?.message}
          {...register('terms')}
        />
        <Button type="submit" fullWidth loading={isSubmitting} loadingText="Creating account…">
          Create account
        </Button>
      </form>
    </AuthPageLayout>
  )
}
