import type { GitHubSyncResult } from '../../api/types'

/** "octo/app" or "any repository". */
export function repoText(repo: string): string {
  return repo || 'any repository'
}

/** What a sync found, e.g. "2 new check-ins from GitHub." */
export function syncText({ created, status }: GitHubSyncResult): string {
  if (status.last_sync_error) return ''
  if (created === 0) return 'Synced. No new pushes to check in.'
  return `Synced. ${created} new check-in${created === 1 ? '' : 's'} from GitHub.`
}

export const PUBLIC_ONLY =
  'HabitSquad only reads your public activity, so pushes to private repositories don’t count.'
