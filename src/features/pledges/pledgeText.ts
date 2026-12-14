import type { Pledge } from '../../api/types'

export const MIN_PLEDGE = 100
export const MAX_PLEDGE = 5000

/** "Rs 1,000" */
export function rupees(amount: number): string {
  return `Rs ${amount.toLocaleString('en-US')}`
}

/** What my pledge's status means, in a sentence. `cause` is the challenge's cause. */
export function pledgeSentence(pledge: Pledge, cause: string): string {
  const amount = rupees(pledge.amount)
  switch (pledge.status) {
    case 'pending':
      return `Your ${amount} payment is waiting for eSewa.`
    case 'paid':
      return `You pledged ${amount}. Complete the challenge to get it back; otherwise it goes to ${cause}.`
    case 'failed':
      return `Your ${amount} payment didn't go through, so nothing was pledged.`
    case 'refund_due':
      return `Your ${amount} will be paid back to you.`
    case 'refunded':
      return `Your ${amount} was paid back.`
    case 'forfeited':
      return `Your ${amount} went to ${cause}.`
  }
}

/** The amount typed in, or an error to show. */
export function checkAmount(text: string): { amount: number } | { error: string } {
  const value = text.trim()
  if (!/^\d+$/.test(value)) return { error: 'Enter a whole number of rupees.' }
  const amount = Number(value)
  if (amount < MIN_PLEDGE) return { error: `Pledge at least ${rupees(MIN_PLEDGE)}.` }
  if (amount > MAX_PLEDGE) return { error: `Pledge at most ${rupees(MAX_PLEDGE)}.` }
  return { amount }
}
