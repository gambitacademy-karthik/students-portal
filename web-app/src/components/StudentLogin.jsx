import { useState } from 'react'
import { useAuth } from '../auth/useAuth.js'

function formatDob(value) {
  const digits = value.replace(/\D/g, '').slice(0, 8)
  if (digits.length > 4) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return digits
}

export default function StudentLogin({ onAuthenticated }) {
  const { error: sessionError, login } = useAuth()
  const [phone, setPhone] = useState('')
  const [dob, setDob] = useState('')
  const [profiles, setProfiles] = useState([])
  const [selectedStudentId, setSelectedStudentId] = useState('')
  const [error, setError] = useState(sessionError)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const result = await login(phone, dob, selectedStudentId)
      if (result.students) {
        setProfiles(result.students)
        setSelectedStudentId(result.students[0]?.id || '')
      } else {
        setProfiles([])
        onAuthenticated()
      }
    } catch (loginError) {
      console.error('Student sign-in failed', loginError)
      setError(loginError.message || 'Unable to sign in. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="auth-brand" aria-hidden="true">♟</div>
        <p className="auth-eyebrow">Gambit Chess Academy</p>
        <h1 id="login-title">Student Portal</h1>
        <p className="auth-description">Sign in with the registered parent mobile and student date of birth.</p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            <span>Registered mobile</span>
            <input
              autoComplete="tel"
              inputMode="numeric"
              maxLength={10}
              onChange={(event) => setPhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
              pattern="[0-9]{10}"
              required
              type="tel"
              value={phone}
            />
          </label>
          <label>
            <span>Student date of birth</span>
            <input
              autoComplete="bday"
              inputMode="numeric"
              maxLength={10}
              onChange={(event) => setDob(formatDob(event.target.value))}
              placeholder="DD/MM/YYYY"
              required
              type="text"
              value={dob}
            />
          </label>

          {profiles.length > 0 && (
            <fieldset className="profile-picker">
              <legend>Select student</legend>
              {profiles.map((profile) => (
                <label className="profile-option" key={profile.id}>
                  <input
                    checked={selectedStudentId === profile.id}
                    name="student-profile"
                    onChange={() => setSelectedStudentId(profile.id)}
                    type="radio"
                    value={profile.id}
                  />
                  <span>{`${profile.f_name || ''} ${profile.l_name || ''}`.trim()}</span>
                </label>
              ))}
            </fieldset>
          )}

          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" disabled={submitting} type="submit">
            {submitting ? 'Verifying…' : profiles.length > 0 ? 'Enter portal' : 'Verify & sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}
