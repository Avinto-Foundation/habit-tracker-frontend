import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { parseApiError } from '../../api/errors'
import {
  getGitHubStatus,
  linkHabitToGitHub,
  syncGitHub,
  unlinkHabitFromGitHub,
} from '../../api/github'
import type { GitHubStatus } from '../../api/types'
import Alert from '../../components/Alert'
import Button from '../../components/Button'
import TextField from '../../components/TextField'
import styles from './GitHub.module.css'
import { PUBLIC_ONLY, repoText } from './githubText'

export interface HabitGitHubLinkProps {
  habitId: number
  habitName: string
  /** Called when linking checked the habit in (so the page can reload its stats). */
  onCheckedIn: () => Promise<void> | void
  /** Class for the `<section>` (the page's section style). */
  className?: string
}

const REPO_HINT =
  'Only pushes to this repository count, e.g. octocat/hello-world (a github.com link works too). Leave it empty to count a push to any repository.'

/**
 * A habit's page → "GitHub": tick this habit off automatically when I push, to any
 * repository or one of them.
 *
 * Only shown once GitHub is connected (Profile → GitHub), since most habits
 * (running, reading…) have nothing to do with it. Then it's one line, "Off" or
 * "On · owner/repo", with "Set up" / "Change" to open the form.
 *
 * Linking syncs straight away, so a push from earlier today counts at once.
 *
 * Accessibility: "Set up" / "Change" says whether the form is open
 * (`aria-expanded`); a labelled field with a hint, field errors next to the field,
 * results in a status region and problems in an alert.
 */
export default function HabitGitHubLink({
  habitId,
  habitName,
  onCheckedIn,
  className,
}: HabitGitHubLinkProps) {
  const [github, setGitHub] = useState<GitHubStatus | null>(null)
  const [loadProblem, setLoadProblem] = useState('')
  const [repo, setRepo] = useState('')
  const [working, setWorking] = useState<'save' | 'unlink' | null>(null)
  const [fieldError, setFieldError] = useState('')
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState('')
  const [open, setOpen] = useState(false) // the form

  useEffect(() => {
    let ignore = false
    getGitHubStatus()
      .then((status) => {
        if (ignore) return
        setGitHub(status)
        setRepo(status.habits.find((linked) => linked.habit === habitId)?.repo ?? '')
      })
      .catch((error: unknown) => {
        if (!ignore) setLoadProblem(parseApiError(error).message ?? '')
      })
    return () => {
      ignore = true
    }
  }, [habitId])

  if (loadProblem)
    return (
      <GitHubSection className={className}>
        <Alert>{loadProblem}</Alert>
      </GitHubSection>
    )
  // Still loading, switched off on the server, or not connected: nothing to show.
  if (!github || !github.available || !github.connected) return null

  const link = github.habits.find((linked) => linked.habit === habitId) ?? null

  function start() {
    setFieldError('')
    setProblem('')
    setDone('')
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!github) return
    start()
    setWorking('save')
    try {
      const saved = await linkHabitToGitHub(habitId, repo.trim())
      setRepo(saved.repo)
      const others = github.habits.filter((linked) => linked.habit !== habitId)
      const updated = {
        ...github,
        habits: [...others, { habit: habitId, name: habitName, icon: '', repo: saved.repo }],
      }
      setGitHub(updated)
      let message = `“${habitName}” now ticks itself off when you push to ${repoText(saved.repo)}.`
      try {
        const result = await syncGitHub()
        if (result.created > 0) {
          message += ' A push from today or yesterday already checked it in.'
          await onCheckedIn()
        }
      } catch {
        // Linking worked; the automatic sync will catch up within 15 minutes.
      }
      setDone(message)
      setOpen(false)
    } catch (error) {
      const { message, fields } = parseApiError(error)
      if (fields.repo) setFieldError(fields.repo)
      else setProblem(message ?? '')
    }
    setWorking(null)
  }

  async function unlink() {
    if (!github) return
    start()
    setWorking('unlink')
    try {
      await unlinkHabitFromGitHub(habitId)
      setGitHub({ ...github, habits: github.habits.filter((linked) => linked.habit !== habitId) })
      setRepo('')
      setOpen(false)
      setDone(`“${habitName}” no longer ticks itself off from GitHub. Its check-ins stay.`)
    } catch (error) {
      setProblem(parseApiError(error).message ?? '')
    }
    setWorking(null)
  }

  return (
    <GitHubSection className={className}>
      {problem && <Alert>{problem}</Alert>}
      <div className={styles.summary}>
        <p className={styles.state}>
          {link ? (
            <>
              <strong>On</strong> · {repoText(link.repo)}
            </>
          ) : (
            <strong>Off</strong>
          )}
        </p>
        <Button
          variant="secondary"
          aria-expanded={open}
          onClick={() => {
            start()
            setOpen((isOpen) => !isOpen)
          }}
        >
          {link ? 'Change' : 'Set up'}
          <span className="sr-only"> GitHub for {habitName}</span>
        </Button>
      </div>
      {open && (
        <>
          <p className={styles.text}>
            {link
              ? `Ticks itself off when you push to ${repoText(link.repo)} on GitHub (@${github.login}).`
              : 'Tick this habit off automatically when you push to GitHub (today or yesterday, like ticking it off yourself).'}
          </p>
          <form onSubmit={(event) => void save(event)} noValidate>
            <TextField
              label="Repository (optional)"
              hint={REPO_HINT}
              error={fieldError || undefined}
              value={repo}
              onChange={(event) => setRepo(event.target.value)}
              maxLength={200}
              autoComplete="off"
              spellCheck={false}
            />
            <div className={styles.actions}>
              <Button
                type="submit"
                loading={working === 'save'}
                loadingText="Saving…"
                disabled={working !== null}
              >
                {link ? 'Save repository' : 'Check in from GitHub'}
              </Button>
              {link && (
                <Button
                  variant="secondary"
                  onClick={() => void unlink()}
                  loading={working === 'unlink'}
                  loadingText="Stopping…"
                  disabled={working !== null}
                >
                  Stop checking in from GitHub
                </Button>
              )}
            </div>
          </form>
          <p className={styles.hint}>{PUBLIC_ONLY}</p>
        </>
      )}
      <p role="status" className={styles.status}>
        {done}
      </p>
    </GitHubSection>
  )
}

function GitHubSection({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby="github-heading" className={className}>
      <h2 id="github-heading">GitHub</h2>
      {children}
    </section>
  )
}
