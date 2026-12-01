import { z } from 'zod'
import type { SquadDetail, SquadInput } from '../../api/types'
import type { Option } from '../habits/habitOptions'

/** Emoji icons to pick from. The first one is the default (same as the backend's). */
export const SQUAD_ICONS: Option[] = [
  { value: '👥', label: 'People' },
  { value: '🏃', label: 'Running' },
  { value: '📚', label: 'Books' },
  { value: '💪', label: 'Strength' },
  { value: '🧘', label: 'Meditation' },
  { value: '🥗', label: 'Salad' },
  { value: '💧', label: 'Water' },
  { value: '✍️', label: 'Writing' },
  { value: '🎸', label: 'Guitar' },
  { value: '🌱', label: 'Seedling' },
  { value: '🎯', label: 'Target' },
  { value: '🔥', label: 'Fire' },
]

/** Rules for the squad form. They match the backend's, which checks again. */
export const squadSchema = z.object({
  name: z.string().trim().min(1, 'Give your squad a name.').max(40, 'Use 40 characters or fewer.'),
  icon: z.string().min(1, 'Choose an icon.'),
  description: z.string().trim().max(160, 'Use 160 characters or fewer.'),
})

export type SquadFormValues = z.input<typeof squadSchema>

export const EMPTY_SQUAD_FORM: SquadFormValues = {
  name: '',
  icon: SQUAD_ICONS[0].value,
  description: '',
}

/** Fill the form from a saved squad (for editing). */
export function squadToFormValues(squad: SquadDetail): SquadFormValues {
  return { name: squad.name, icon: squad.icon, description: squad.description }
}

/** The checked form as the API expects it. */
export function toSquadInput(values: SquadFormValues): SquadInput {
  return { name: values.name.trim(), icon: values.icon, description: values.description.trim() }
}
