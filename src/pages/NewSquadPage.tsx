import { useNavigate } from 'react-router'
import { createSquad } from '../api/squads'
import SquadForm from '../features/squads/SquadForm'
import { EMPTY_SQUAD_FORM } from '../features/squads/squadSchema'
import { APP_NAME } from '../utils/constants'

/**
 * "New squad" (`/squads/new`): the squad form, empty. Saving creates the squad
 * (I become its owner) and opens its page, ready to invite friends.
 */
export default function NewSquadPage() {
  const navigate = useNavigate()

  return (
    <section>
      <title>{`New squad | ${APP_NAME}`}</title>
      <h1>New squad</h1>
      <p>A small private group (up to 10 people) who see each other's habits and streaks.</p>
      <SquadForm
        initialValues={EMPTY_SQUAD_FORM}
        submitLabel="Create squad"
        submittingText="Creating…"
        cancelTo="/squads"
        onSubmit={async (data) => {
          const squad = await createSquad(data)
          navigate(`/squads/${squad.id}`, {
            state: { notice: `“${squad.name}” was created. Now invite some friends.` },
          })
        }}
      />
    </section>
  )
}
