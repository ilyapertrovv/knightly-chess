import { useState } from 'react'
import { ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { cloud, saveAccount, SignOut, type Account } from './Account'
import { guides } from './Guides'
import { read, save, defaults, type Config } from './game'
import { defaultsPrefs, type Prefs } from './players'
export const mentors = ['Guide', 'Tactician', 'Strategist']
const levels = ['Beginner', 'Amateur', 'Advanced', 'Expert']
export function PlayerSetup({
  user,
  done,
  cancel,
}: {
  user: Account
  done: (u: Account) => void
  cancel?: () => void
}) {
  const [step, next] = useState(cancel ? 2 : 0),
    [username, name] = useState(user.profile?.username ?? ''),
    [level, choose] = useState(user.level || 'Beginner'),
    [coach, pick] = useState(user.coach || mentors[0])
  const [dots, show] = useState(read('prefs', defaultsPrefs).dots),
    [voice, speak] = useState(!!read('prefs', defaultsPrefs).flags?.narrate)
  const [error, fail] = useState(''),
    [busy, wait] = useState(false)
  async function submit() {
    fail('')
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username.trim())) {
      fail('Use 3–20 letters, numbers or underscores.')
      return
    }
    if (step < 2) {
      next(step + 1)
      return
    }
    wait(true)
    try {
      const prefs: Prefs = {
        ...defaultsPrefs,
        ...read('prefs', {}),
        name: user.profile?.name || username.trim(),
        details: { Username: username.trim(), Status: user.profile?.status || '' },
        symbol: user.profile?.symbol,
        flair: user.profile?.flair,
      }
      const updated = user.profile?.username === username.trim() ? user : await saveAccount(user, prefs)
      const info = await cloud(user.subject, 'setup', { level, coach })
      const current = read<Prefs>('prefs', defaultsPrefs)
      save('prefs', { ...current, dots, flags: { ...current.flags, narrate: voice } })
      save('guide',mentors.indexOf(coach))
      save('config', { ...defaults, ...read<Partial<Config>>('config', {}), mentor: mentors.indexOf(coach) })
      done({ ...updated, ...info })
    } catch (e) {
      fail((e as Error).message)
      wait(false)
    }
  }
  return (
    <main className="startScreen">
      <form
        className="playerSetup"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div className="startBrand">
          <img src="/knight.svg" width="34" alt="" /> Knightly{' '}
          <small>
            {user.owner ? 'Administrator · Diamond' : cancel ? 'Preferences' : 'Step ' + (step + 1) + ' of 3'}
          </small>
        </div>
        {!cancel && (
          <div className="setupSteps">
            {[0, 1, 2].map((i) => (
              <i key={i} className={i <= step ? 'filled' : ''} />
            ))}
          </div>
        )}
        <h1>{['Choose your username', 'How do you play?', 'Pick your coach'][step]}</h1>
        {step === 0 ? (
          <>
            <p>This name appears beside your moves. You can edit it later in Profile.</p>
            <label>
              Username
              <input
                autoFocus
                placeholder="your_name"
                maxLength={20}
                value={username}
                onChange={(e) => name(e.target.value)}
                autoComplete="username"
              />
            </label>
            <small>3–20 letters, numbers or underscores. Display names can be shared.</small>
            <div className="notice">
              <ShieldCheck size={22} />
              Games and training are backed up to your account. Club administrators can review completed games
              and manage ratings.
            </div>
          </>
        ) : step === 1 ? (
          <>
            <p>Choose a starting Knightly rating. This is separate from your puzzle and bot ratings.</p>
            {levels.map((l, i) => (
              <button
                type="button"
                key={l}
                className="optionCard"
                aria-pressed={l === level}
                onClick={() => choose(l)}
              >
                <span className="chessLevel">{['♟', '♞', '♜', '♛'][i]}</span>
                <span>
                  <b>{l}</b>
                  <small>
                    {
                      [
                        'I’m learning how the pieces move.',
                        'I know the rules and play occasionally.',
                        'I spot tactics and plan ahead.',
                        'I play competitively.',
                      ][i]
                    }
                  </small>
                </span>
                <strong>{[100, 250, 500, 1000][i]} Elo</strong>
              </button>
            ))}
          </>
        ) : (
          <>
            <p>Your Coach Mode sessions will start with this teaching style.</p>
            {guides.map(({ icon: Icon, style, desc }, i) => (
              <button
                type="button"
                key={style}
                className="optionCard"
                aria-pressed={coach === mentors[i]}
                onClick={() => pick(mentors[i])}
              >
                <Icon />
                <span>
                  <b>
                    {mentors[i]} · {i===0?'Levy-inspired explanations':style}
                  </b>
                  <small>{desc}</small>
                </span>
                {coach === mentors[i] && <Check size={17} />}
              </button>
            ))}
            <label className="switch">
              Show legal moves
              <input type="checkbox" checked={dots} onChange={(e) => show(e.target.checked)} />
            </label>
            <label className="switch">
              Read coach feedback aloud
              <input type="checkbox" checked={voice} onChange={(e) => speak(e.target.checked)} />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="setupActions">
          {cancel ? (
            <button type="button" onClick={cancel}>
              Cancel
            </button>
          ) : step ? (
            <button type="button" disabled={busy} onClick={() => next(step - 1)}>
              Back
            </button>
          ) : (
            <SignOut />
          )}
          <button className="primary" disabled={busy}>
            {busy ? 'Saving…' : step === 2 ? (cancel ? 'Save preferences' : 'Start playing') : 'Continue'}{' '}
            <ArrowRight size={16} />
          </button>
        </div>
      </form>
    </main>
  )
}
