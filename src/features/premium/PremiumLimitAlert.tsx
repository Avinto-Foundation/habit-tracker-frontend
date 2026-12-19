import { Link } from 'react-router'
import Alert from '../../components/Alert'

/** A free-plan limit was reached: the server's explanation and a way to Premium. */
export default function PremiumLimitAlert({ message }: { message: string }) {
  return (
    <Alert>
      {message} <Link to="/premium">See Premium plans</Link>
    </Alert>
  )
}
