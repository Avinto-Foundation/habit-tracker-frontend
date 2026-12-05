import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { makeFeedItem } from '../test/feed'
import { apiUrl, server } from '../test/server'
import { cursorFrom, getFeed } from './feed'

describe('feed API calls', () => {
  it('getFeed() gets the first page', async () => {
    const page = { next: null, previous: null, results: [makeFeedItem(1)] }
    let query = ''
    server.use(
      http.get(apiUrl('/feed/'), ({ request }) => {
        query = new URL(request.url).search
        return HttpResponse.json(page)
      }),
    )

    expect(await getFeed()).toEqual(page)
    expect(query).toBe('')
  })

  it('getFeed() sends the squad and the cursor', async () => {
    let params = new URLSearchParams()
    server.use(
      http.get(apiUrl('/feed/'), ({ request }) => {
        params = new URL(request.url).searchParams
        return HttpResponse.json({ next: null, previous: null, results: [] })
      }),
    )

    await getFeed({ squad: 5, cursor: 'abc' })
    expect(params.get('squad')).toBe('5')
    expect(params.get('cursor')).toBe('abc')
  })

  it('cursorFrom() reads the cursor from the next link', () => {
    expect(cursorFrom('http://localhost:8000/api/feed/?cursor=cD0yMDI2&squad=5')).toBe('cD0yMDI2')
    expect(cursorFrom(null)).toBeNull()
    expect(cursorFrom('not a url')).toBeNull()
  })
})
