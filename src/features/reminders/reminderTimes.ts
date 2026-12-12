/** Every quarter hour of the day as "HH:MM" ("00:00", "00:15" … "23:45"). */
export const REMINDER_TIMES: string[] = Array.from({ length: 96 }, (_, index) => {
  const hours = String(Math.floor(index / 4)).padStart(2, '0')
  const minutes = String((index % 4) * 15).padStart(2, '0')
  return `${hours}:${minutes}`
})

/** "20:00" → "8:00 pm", "00:15" → "12:15 am". */
export function timeLabel(value: string): string {
  const [hours, minutes] = value.split(':').map(Number)
  const suffix = hours < 12 ? 'am' : 'pm'
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`
}
