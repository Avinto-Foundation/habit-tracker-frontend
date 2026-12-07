import { describe, expect, it } from 'vitest'
import { fakeReceivedNudges, fakeSendNudge, makeNudge } from '../test/nudges'
import { listNudges, sendNudge } from './nudges'

describe('nudge API calls', () => {
  it('sendNudge() sends the username and message', async () => {
    const sent = fakeSendNudge()

    const nudge = await sendNudge('aarav', 'you_got_this')

    expect(sent).toEqual([{ username: 'aarav', message: 'you_got_this' }])
    expect(nudge.message_text).toBe("You've got this!")
  })

  it('listNudges() gets the nudges I received', async () => {
    const nudges = [makeNudge(2), makeNudge(1)]
    fakeReceivedNudges(nudges)

    expect(await listNudges()).toEqual(nudges)
  })
})
