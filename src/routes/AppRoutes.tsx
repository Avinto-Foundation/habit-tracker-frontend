import { Route, Routes } from 'react-router'
import AppLayout from '../components/AppLayout'
import ChallengePage from '../pages/ChallengePage'
import ComponentsPreviewPage from '../pages/ComponentsPreviewPage'
import EditHabitPage from '../pages/EditHabitPage'
import EditSquadPage from '../pages/EditSquadPage'
import FeedPage from '../pages/FeedPage'
import ForgotPasswordPage from '../pages/ForgotPasswordPage'
import FriendsPage from '../pages/FriendsPage'
import GitHubCallbackPage from '../pages/GitHubCallbackPage'
import HabitDetailPage from '../pages/HabitDetailPage'
import HabitsPage from '../pages/HabitsPage'
import InvitePage from '../pages/InvitePage'
import LoginPage from '../pages/LoginPage'
import NewChallengePage from '../pages/NewChallengePage'
import NewHabitPage from '../pages/NewHabitPage'
import NewSquadPage from '../pages/NewSquadPage'
import NotFoundPage from '../pages/NotFoundPage'
import PersonProfilePage from '../pages/PersonProfilePage'
import PledgeReturnPage from '../pages/PledgeReturnPage'
import ProfilePage from '../pages/ProfilePage'
import ResetPasswordPage from '../pages/ResetPasswordPage'
import SignupPage from '../pages/SignupPage'
import SquadPage from '../pages/SquadPage'
import SquadsPage from '../pages/SquadsPage'
import TodayPage from '../pages/TodayPage'
import UnsubscribePage from '../pages/UnsubscribePage'
import WelcomePage from '../pages/WelcomePage'
import ProtectedRoute from './ProtectedRoute'

/**
 * All the app's pages, one `<Route>` per URL.
 * - Routes inside `<AppLayout>` get the shared header and `<main>`.
 * - Routes inside `<ProtectedRoute>` need a login.
 */
export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        {/* Public pages */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        {/* Works logged in or not */}
        <Route path="/invite/:code" element={<InvitePage />} />
        <Route path="/unsubscribe/:token" element={<UnsubscribePage />} />
        {import.meta.env.DEV && (
          <Route path="/dev/components" element={<ComponentsPreviewPage />} />
        )}

        {/* Pages that need a login */}
        <Route element={<ProtectedRoute />}>
          <Route path="/" element={<TodayPage />} />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/feed" element={<FeedPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/friends" element={<FriendsPage />} />
          <Route path="/people/:username" element={<PersonProfilePage />} />
          <Route path="/squads" element={<SquadsPage />} />
          <Route path="/squads/new" element={<NewSquadPage />} />
          <Route path="/squads/:id" element={<SquadPage />} />
          <Route path="/squads/:id/edit" element={<EditSquadPage />} />
          <Route path="/squads/:id/challenges/new" element={<NewChallengePage />} />
          <Route path="/challenges/:id" element={<ChallengePage />} />
          {/* eSewa sends people back here after paying a pledge. */}
          <Route path="/pledges/:uuid/done" element={<PledgeReturnPage />} />
          <Route path="/pledges/:uuid/failed" element={<PledgeReturnPage />} />
          {/* GitHub sends people back here after connecting. */}
          <Route path="/github/callback" element={<GitHubCallbackPage />} />
          <Route path="/habits" element={<HabitsPage />} />
          <Route path="/habits/new" element={<NewHabitPage />} />
          <Route path="/habits/:id" element={<HabitDetailPage />} />
          <Route path="/habits/:id/edit" element={<EditHabitPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
