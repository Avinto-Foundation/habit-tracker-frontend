import { isAxiosError } from 'axios'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { parseApiError } from '../api/errors'
import { getSquad, updateSquad } from '../api/squads'
import type { SquadDetail } from '../api/types'
import Alert from '../components/Alert'
import LoadingScreen from '../components/LoadingScreen'
import SquadForm from '../features/squads/SquadForm'
import { squadToFormValues } from '../features/squads/squadSchema'
import { APP_NAME } from '../utils/constants'

type Loaded =
  | { status: 'ready'; squad: SquadDetail }
  | { status: 'not-found' }
  | { status: 'error'; message: string }

/**
 * "Edit squad" (`/squads/:id/edit`): owner only. Loads the squad, fills the form
 * and saves with PATCH, then goes back to the squad's page.
 */
export default function EditSquadPage() {
  const { id } = useParams()
  const squadId = Number(id)
  const validId = Number.isInteger(squadId) && squadId > 0
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<(Loaded & { id: number }) | null>(null)
  const state = loaded?.id === squadId ? loaded : null

  useEffect(() => {
    if (!validId) return
    let ignore = false
    getSquad(squadId)
      .then((squad) => !ignore && setLoaded({ status: 'ready', squad, id: squadId }))
      .catch((error: unknown) => {
        if (ignore) return
        if (isAxiosError(error) && error.response?.status === 404) {
          setLoaded({ status: 'not-found', id: squadId })
        } else {
          setLoaded({ status: 'error', message: parseApiError(error).message ?? '', id: squadId })
        }
      })
    return () => {
      ignore = true
    }
  }, [squadId, validId])

  if (!validId || state?.status === 'not-found') {
    return (
      <section>
        <title>{`Squad not found | ${APP_NAME}`}</title>
        <h1>Squad not found</h1>
        <p>This squad doesn't exist or you're not in it.</p>
        <Link to="/squads">Back to your squads</Link>
      </section>
    )
  }
  if (!state) return <LoadingScreen label="Loading squad…" />
  if (state.status === 'error') {
    return (
      <section>
        <h1>Edit squad</h1>
        <Alert>{state.message}</Alert>
      </section>
    )
  }

  const { squad } = state
  if (squad.my_role !== 'owner') {
    return (
      <section>
        <title>{`Edit squad | ${APP_NAME}`}</title>
        <h1>Edit squad</h1>
        <p>
          Only the squad owner, {squad.owner.full_name}, can edit “{squad.name}”.
        </p>
        <Link to={`/squads/${squad.id}`}>Back to the squad</Link>
      </section>
    )
  }

  return (
    <section>
      <title>{`Edit ${squad.name} | ${APP_NAME}`}</title>
      <h1>Edit squad</h1>
      <SquadForm
        initialValues={squadToFormValues(squad)}
        submitLabel="Save changes"
        submittingText="Saving…"
        cancelTo={`/squads/${squad.id}`}
        onSubmit={async (data) => {
          await updateSquad(squad.id, data)
          navigate(`/squads/${squad.id}`, { state: { notice: 'Changes saved.' } })
        }}
      />
    </section>
  )
}
