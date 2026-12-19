import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { isPremiumRequired, parseApiError } from '../../api/errors'
import type { SquadInput } from '../../api/types'
import Alert from '../../components/Alert'
import PremiumLimitAlert from '../premium/PremiumLimitAlert'
import Button from '../../components/Button'
import LinkButton from '../../components/LinkButton'
import TextField from '../../components/TextField'
import formStyles from '../habits/HabitForm.module.css'
import { withCurrent } from '../habits/habitOptions'
import { SQUAD_ICONS, squadSchema, toSquadInput, type SquadFormValues } from './squadSchema'

const FORM_FIELDS = ['name', 'icon', 'description'] as const
type FormField = (typeof FORM_FIELDS)[number]

export interface SquadFormProps {
  initialValues: SquadFormValues
  /** e.g. "Create squad". */
  submitLabel: string
  /** e.g. "Creating…". */
  submittingText: string
  /** Saves the squad. Throw the API error and the form shows it. */
  onSubmit: (data: SquadInput) => Promise<void>
  /** Where "Cancel" goes. */
  cancelTo: string
}

/**
 * The create / edit squad form: name, icon and an optional description.
 *
 * Accessibility: the icons are real radio buttons in a `<fieldset>` with a
 * `<legend>` (arrow keys move between them), each named ("Running"); backend
 * errors appear under the right field and focus moves to the first one.
 */
export default function SquadForm({
  initialValues,
  submitLabel,
  submittingText,
  onSubmit,
  cancelTo,
}: SquadFormProps) {
  const [formError, setFormError] = useState<string | null>(null)
  // The free plan's limit was reached: the message gets a link to Premium.
  const [needsPremium, setNeedsPremium] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SquadFormValues>({
    resolver: zodResolver(squadSchema),
    defaultValues: initialValues,
  })
  const icons = withCurrent(SQUAD_ICONS, initialValues.icon)

  const submit = handleSubmit(async (values) => {
    setFormError(null)
    setNeedsPremium(false)
    try {
      await onSubmit(toSquadInput(values))
    } catch (error) {
      const { fields, message } = parseApiError(error)
      setNeedsPremium(isPremiumRequired(error))
      const known = Object.entries(fields).filter(([name]) =>
        FORM_FIELDS.includes(name as FormField),
      )
      known.forEach(([name, text], index) =>
        setError(name as FormField, { message: text }, { shouldFocus: index === 0 }),
      )
      const other = Object.entries(fields)
        .filter(([name]) => !FORM_FIELDS.includes(name as FormField))
        .map(([, text]) => text)
      setFormError(message ?? other[0] ?? null)
    }
  })

  return (
    <form onSubmit={submit} noValidate className={formStyles.form}>
      {formError &&
        (needsPremium ? <PremiumLimitAlert message={formError} /> : <Alert>{formError}</Alert>)}

      <TextField
        label="Name"
        placeholder="e.g. Morning runners"
        autoComplete="off"
        maxLength={40}
        error={errors.name?.message}
        {...register('name')}
      />

      <fieldset
        className={formStyles.group}
        aria-describedby={errors.icon ? 'squad-icon-error' : undefined}
      >
        <legend className={formStyles.legend}>Icon</legend>
        <div className={formStyles.choices}>
          {icons.map((icon) => (
            <label key={icon.value} className={formStyles.iconChoice}>
              <input
                type="radio"
                value={icon.value}
                aria-label={icon.label}
                className="sr-only"
                {...register('icon')}
              />
              <span aria-hidden="true">{icon.value}</span>
            </label>
          ))}
        </div>
        {errors.icon?.message && (
          <p id="squad-icon-error" className={formStyles.error}>
            <CircleAlert size={16} aria-hidden="true" />
            {errors.icon.message}
          </p>
        )}
      </fieldset>

      <TextField
        label="Description (optional)"
        hint="What the squad is about, e.g. “5 km before 8 am, every weekday”"
        autoComplete="off"
        maxLength={160}
        error={errors.description?.message}
        {...register('description')}
      />

      <div className={formStyles.actions}>
        <Button type="submit" loading={isSubmitting} loadingText={submittingText}>
          {submitLabel}
        </Button>
        <LinkButton to={cancelTo} variant="secondary">
          Cancel
        </LinkButton>
      </div>
    </form>
  )
}
