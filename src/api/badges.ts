import { api } from './client'
import type { MyBadges } from './types'

/** GET /badges/: my points, level and every badge (earned or not). */
export async function getMyBadges(): Promise<MyBadges> {
  const response = await api.get<MyBadges>('/badges/')
  return response.data
}
