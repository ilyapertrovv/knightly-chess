import {Neo} from './Neo'
import {Offline} from './Offline'
import {HomeOrder} from './ActivityCenter'
import {serviceAuth} from './Google'
import {skins,SkinPicker,useSkin} from './Skins'
import {Soft} from './Soft'
import { Sender } from './Inbox'
import { Plans } from './Plans'
import { sections } from './Hub'
import { useState, useEffect, useLayoutEffect } from 'react'
import { DEFAULT_POSITION } from 'chess.js'
import {
  Grid2X2,
  Gamepad2,
  UserRound,
  Monitor,
  Users,
  GraduationCap,
  Bell,
  Lock,
  Diamond,
  Accessibility,
  Check,
} from 'lucide-react'
import { Modal } from './controls'
import { Board } from './Board'
import { type Prefs } from './players'
import { guides } from './Guides'
import { read, save } from './game'
import { clack, setSound, setVolume } from './sound'
import { hosted, Membership, type Account } from './Account'
import { Marble, Walnut, Regal, Glacier } from './Marble'
import { Pearl } from './Pearl'
import { Piece as Classic } from './Pieces'
const pages = [
  'Board & Pieces',
  'Gameplay',
  'Profile',
  'Interface',
  'Social',
  'Coach',
  'Notifications',
  'Account',
  'Membership',
  'Accessibility',
]
const icons = [
  Grid2X2,
  Gamepad2,
  UserRound,
  Monitor,
  Users,
  GraduationCap,
  Bell,
  Lock,
  Diamond,
  Accessibility,
]
const pieces = {
  soft: Soft,
  neo: Neo,
  marble: Marble,
  pearl: Pearl,
  classic: Classic,
  walnut: Walnut,
  glacier: Glacier,
  regal: Regal,
}
const palettes = [
  ['Meadow', '#eeeed2', '#769656'],
  ['Glass', '#a2aeba', '#445268'],
  ['Ice', '#edf5ff', '#92b8ca'],
  ['Bark', '#f9dbad', '#8a5137'],
  ['Marble', '#ebebeb', '#797b80'],
  ['Moss', '#e4eacf', '#538268'],
  ['Sand', '#ffebcf', '#bf8b62'],
  ['Slate', '#e4ebf5', '#748da9'],
  ['Ivory', '#f2ebdc', '#a79881'],
  ['Ocean', '#d7efee', '#438994'],
  ['Rose', '#ffe9ef', '#b47592'],
  ['Clay', '#ffddc9', '#b55b43'],
  ['Amber', '#fff2cb', '#b7782a'],
  ['Iris', '#ebe9fa', '#8b83bc'],
  ['Cobalt', '#e6f1ff', '#5679c0'],
  ['Sage', '#dde1d3', '#859080'],
  ['Walnut', '#e1bd8f', '#754630'],
  ['Midnight', '#a2acbb', '#30384c'],
  ['Lagoon', '#d9f5ee', '#399697'],
  ['Stone', '#efeeeb', '#969693'],
]
export function Preferences({
  login,
  initial,
  user,
  prefs,
  sound,
  volume,
  commit,
  close,
  profile,
  welcome,
}: {
  login?: (a: Account) => void
  initial: number
  user?: Account
  prefs: Prefs
  sound: boolean
  volume: number
  commit: (p: Prefs, s: boolean, v: number) => void
  close: () => void
  profile: () => void
  welcome: () => void
}) {
  const [page, go] = useState(initial),
    [tab, switchTab] = useState(0),
    [query, search] = useState('')
  const [p, change] = useState(prefs),
    [vol, level] = useState(volume),
    [enabled, mute] = useState(sound),
    [coach, choose] = useState(() => read<number>('guide', 0))
  const patch = (s: Partial<Prefs>) => {
    const follow = s.skin !== undefined || (s.flags && !!s.flags.light !== !!p.flags?.light)
    change({...p,...s,...(follow?{theme:'meadow',lightSquare:undefined,darkSquare:undefined}:{})})
  }
  const plus = !hosted || (user?.trial && user.trial.until > Date.now())
  const flags = p.flags ?? {}
  useSkin(p.skin,!!flags.light)
  const [matched, setMatched] = useState(['#ececcf','#739552'])
  useLayoutEffect(()=>{
    const body=document.body, colors=getComputedStyle(body)
    const light=colors.getPropertyValue('--pale').trim()||'#ececcf'
    const dark=colors.getPropertyValue('--tile').trim()||'#739552'
    setMatched([light,dark])
    body.dataset.boardPreview='true'
    body.style.setProperty('--preview-pale',p.theme==='custom'?p.lightSquare||light:light)
    body.style.setProperty('--preview-tile',p.theme==='custom'?p.darkSquare||dark:dark)
    return ()=>{
      delete body.dataset.boardPreview
      body.style.removeProperty('--preview-pale')
      body.style.removeProperty('--preview-tile')
    }
  },[p.skin,flags.light,p.theme,p.lightSquare,p.darkSquare])
  const dirty=JSON.stringify(p)!==JSON.stringify(prefs)||vol!==volume||enabled!==sound||coach!==read('guide',0)
  useEffect(()=>{
    if(!dirty)return
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>window.removeEventListener('beforeunload',warn)
  },[dirty])
  const flag = (key: string, label: string, defaultOn = true) =>
    toggle(label, flags[key] ?? defaultOn, (v) => patch({ flags: { ...flags, [key]: v } }))
  const [cleared, report] = useState('')
  const puzzles = (
    <>
      {flag('goals', 'Show puzzle goals')}
      {flag('mistakes', 'Show mistake feedback')}
      {flag('hints', 'Allow coach hints')}
    </>
  )
  const general = (
    <>
      {(!p.skin||p.skin==='original')&&flag('light', 'Light interface', false)}
      {flag('warning', 'Low-time warning')}
      {flag('badges', 'Show membership badges')}
      {(!p.skin||p.skin==='original')&&toggle('Midnight mountains', !p.classic, (v) => patch({ classic: !v }))}
    </>
  )

  function toggle(label: string, checked: boolean, on: (b: boolean) => void) {
    return (
      <label className="switch">
        {label}
        <input type="checkbox" checked={checked} onChange={(e) => on(e.target.checked)} />
      </label>
    )
  }
  function cancel() {
    if(dirty&&!confirm('Discard your unsaved settings?'))return false
    if (enabled !== sound) setSound(sound)
    setVolume(volume)
    close()
    return true
  }
  const matches = pages
    .map((label, i) => ({ label, i }))
    .filter(({ label, i }) =>
      (
        label +
        ' ' +
        [
          'colors sounds volume textures coordinates pieces soft staunton',
          'arrows legal moves premove auto promote queen castling focus live daily games confirm vacation puzzle history timer rating time warning engine feedback',
          'name avatar flair',
          'mountains welcome sidebar dark light badges ratings streaks popups website designs themes styles home dashboard arrange order '+Object.values(skins).join(' '),
          'chat challenge alerts online friends',
          'review coach cues skills reminders',
          'training notifications reminders',
          'sign out',
          'plus free gold diamond billing',
          'language motion voice control sound',
        ][i]
      )
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
  return (
    <Modal title="Settings" close={cancel}>
      <div className={'preferences' + (page ? ' widePrefs' : '')}>
        <aside>
          <input
            placeholder="Search settings"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {matches.map(({ label, i }) => {
            const I = icons[i]
            return (
              <button
                key={i}
                aria-pressed={page === i}
                onClick={() => {
                  go(i)
                  if (i===0 && /piece|soft|staunton/i.test(query)) switchTab(1)
                  if (i === 0 && /sound|volume/i.test(query)) switchTab(2)
                }}
              >
                <I size={17} />
                {label}
              </button>
            )
          })}
          {!matches.length && <small>No matching settings.</small>}
        </aside>
        <div className="prefBody">
          <h3>{pages[page]}</h3>
          {page === 0 && (
            <>
              <div className="segmented">
                {['Boards', 'Pieces', 'Sounds'].map((label, i) => (
                  <button key={i} className={tab === i ? 'active' : ''} onClick={() => switchTab(i)}>
                    {label}
                  </button>
                ))}
              </div>
              {tab === 0 ? (
                <>
                  <div className="swatches">
                    {palettes.map(([label, baseLight, baseDark]) => {
                      const [light,dark]=label==='Meadow'?matched:[baseLight,baseDark]
                      const active =
                        p.theme === 'custom'
                          ? p.lightSquare === light && p.darkSquare === dark
                          : p.theme === label.toLowerCase()
                      return (
                        <button
                          key={label}
                          aria-label={label==='Meadow'?'Match interface':label}
                          title={label==='Meadow'?'Match interface':label}
                          aria-pressed={active}
                          style={{
                            background:
                              'conic-gradient(' +
                              dark +
                              ' 25%,' +
                              light +
                              ' 0 50%,' +
                              dark +
                              ' 0 75%,' +
                              light +
                              ' 0)',
                          }}
                          onClick={() =>
                            patch({
                              theme: label==='Meadow'?'meadow':'custom',
                              lightSquare: light,
                              darkSquare: dark,
                            })
                          }
                        >
                          {active && <Check size={21} />}
                        </button>
                      )
                    })}
                  </div>
                  <div className="botShelf">
                    <select
                      aria-label="Board texture"
                      value={p.texture ?? 'Solid'}
                      onChange={(e) => patch({ texture: e.target.value })}
                    >
                      {['Solid', 'Wood grain', 'Linen', 'Facets', 'Stone'].map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                    {(['lightSquare', 'darkSquare'] as const).map((k, i) => (
                      <label key={k}>
                        {i ? 'Dark' : 'Light'}
                        <input
                          type="color"
                          value={p.theme==='custom'?p[k]??matched[i]:matched[i]}
                          onChange={(e) => patch({ theme:'custom',lightSquare:p.theme==='custom'?p.lightSquare??matched[0]:matched[0],darkSquare:p.theme==='custom'?p.darkSquare??matched[1]:matched[1],[k]:e.target.value })}
                        />
                      </label>
                    ))}
                  </div>
                  {toggle('Show board coordinates', p.coords, (coords) => patch({ coords }))}
                </>
              ) : tab === 1 ? (
                <div className="pieceChoices">
                  {(Object.keys(pieces) as (keyof typeof pieces)[]).map((k) => {
                    const Icon = pieces[k],
                      exclusive = ['glacier', 'regal'].includes(k)
                    return (
                      <button
                        key={k}
                        aria-pressed={(p.pieces ?? 'soft') === k}
                        onClick={() => (exclusive && !plus ? go(8) : patch({ pieces: k, pieceRevision: 1 }))}
                      >
                        <span>
                          <Icon type="p" color="w" />
                          <Icon type="n" color="b" />
                          <Icon type="q" color="w" />
                        </span>
                        {k==='soft'?'Soft Staunton':k==='neo'?'Neo Staunton':k}
                        {exclusive ? ' · Gold+' : ''}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <>
                  {toggle('Sound effects', enabled, (v) => {
                    mute(v)
                    setSound(v)
                  })}
                  <label>
                    Volume · {vol}%
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={vol}
                      onChange={(e) => {
                        level(+e.target.value)
                        setVolume(+e.target.value)
                      }}
                    />
                  </label>
                  <div className="botShelf">
                    {['Move', 'Capture', 'Check', 'Castle', 'Game end'].map((name, i) => (
                      <button
                        className="smallBtn"
                        disabled={!enabled}
                        key={name}
                        onClick={() => clack(['e4', 'x', '+', 'O-O', 'end'][i])}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
          {page === 1 && (
            <>
              <h4>General</h4>
              {flag('queen', 'Always promote to queen', false)}
              <small>Hold Alt to choose another piece.</small>
              {flag('resign', 'Confirm resignation and draw offers')}
              {flag('focus', 'Start Play in focus mode', false)}
              {flag('white', 'Keep White on bottom', false)}
              {toggle('Show legal moves', p.dots, (dots) => patch({ dots }))}
              {toggle('Helper arrows', p.helpers !== false, (helpers) => patch({ helpers }))}
              <p>
                Right-drag to draw. Hold Shift for red, Alt for blue or Ctrl for yellow. Use F to flip and the
                arrow keys to step.
              </p>
              <label>
                Castling method{' '}
                <select
                  value={flags.rook ? 'rook' : 'normal'}
                  onChange={(e) =>
                    patch({
                      flags: { ...flags, rook: e.target.value === 'rook' },
                    })
                  }
                >
                  <option value="normal">King to destination</option>
                  <option value="rook">Also allow king to rook</option>
                </select>
              </label>
              <h4>Live games</h4>
              {flag('premove', 'Enable premoves')}
              <small>
                Queue one move on your opponent’s turn. Escape or right-click cancels it. Illegal replies are
                discarded.
              </small>
              {flag('warning', 'Low-time warning')}
              {flag('confirm', 'Confirm each move', false)}
              {user?.trial?.plan === 'Diamond' && user.trial.until > Date.now() ? (
                flag('multi', 'Switch between live rooms', false)
              ) : (
                <button className="labRow" onClick={() => go(8)}>
                  Multiple live rooms · Diamond →
                </button>
              )}
              <h4>Daily games</h4>
              {flag('dailyConfirm', 'Confirm daily moves')}
              {flag('claim', 'Automatically claim timeout wins')}
              {flag('after', 'Switch rooms after moving', false)}
              <small>
                Select 1 day per move online. Use Vacation on your turn to pause for up to 15 days per game.
              </small>
              <h4>Analysis</h4>
              {flag('engine', 'Engine evaluation in game review')}
              {flag('feedback', 'Post-game feedback')}
              {flag('timestamps', 'Show move timestamps')}
              {flag('grades', 'Show move classification icons')}
              <h4>Puzzles</h4>
              {flag('points', 'Collect puzzle points')}
              {flag('rating', 'Always show puzzle rating', false)}
              {puzzles}
              {flag('timer', 'Show timer')}
              <label>
                Puzzle Rush difficulty
                <select
                  value={flags.hard ? 'hard' : 'normal'}
                  onChange={(e) =>
                    patch({
                      flags: { ...flags, hard: e.target.value === 'hard' },
                    })
                  }
                >
                  <option value="normal">Under 1400</option>
                  <option value="hard">1400 and higher</option>
                </select>
              </label>
              <h4>Training history</h4>
              {['Rated puzzles', 'Puzzle Rush', 'Endgames'].map((label, i) => (
                <button
                  className="labRow"
                  key={label}
                  onClick={() => {
                    if (!confirm('Permanently reset ' + label + ' on this device?')) return
                    const ok =
                      i === 0
                        ? save('daily', []) && save('puzzleStats', null)
                        : i === 1
                          ? save('rushBest', 0)
                          : save('labSolved', [])
                    report(ok ? label + ' cleared. Reopen training to refresh.' : 'Storage unavailable.')
                    if (ok) window.dispatchEvent(new Event('clearTraining'))
                  }}
                >
                  Reset {label}
                </button>
              ))}
              <small role="status">{cleared}</small>
            </>
          )}
          {page === 2 && (
            <button
              className="smallBtn"
              onClick={() => {
                if(cancel())profile()
              }}
            >
              Edit {p.name}’s profile →
            </button>
          )}
          {page === 3 && (
            <>
              <SkinPicker value={p.skin} select={skin=>patch({skin})}/>
              {general}
              {flag('ratings', 'Show bot ratings during games')}
              {flag('streak', 'Show puzzle streaks')}
              {flag('points', 'Collect puzzle points')}
              {flag('feedback', 'Post-game feedback')}
              <h4>Home</h4>
              <HomeOrder value={p.homeOrder} update={homeOrder=>patch({homeOrder})}/>
              {serviceAuth&&<Offline/>}

              {flag('featured', 'Watch Arena', false)}
              {flag('daily', 'Show Daily Puzzle')}
              <h4>Customize sidebar</h4>
              {sections
                .filter((t) => t !== 'Home')
                .map((t) => (
                  <div key={t}>
                    {toggle(t, !p.hidden?.includes(t), (show) =>
                      patch({
                        hidden: show ? p.hidden?.filter((x) => x !== t) : [...(p.hidden ?? []), t],
                      }),
                    )}
                  </div>
                ))}
              <h4>Popups</h4>
              {flag('popups', 'Show popups')}
              {flags.popups !== false && (
                <>
                  {flag('moves', 'Daily move alerts')}
                  {flag('friend', 'Friend request alerts')}
                  {flag('challenge', 'Challenge alerts')}
                  {flag('tournament', 'Tournament reminders')}
                </>
              )}

              <button
                className="link"
                onClick={() => {
                  if(cancel())welcome()
                }}
              >
                Replay Get Started
              </button>
            </>
          )}
          {page === 4 && (
            <>
              <p>Social features are unavailable on this site.</p>
            </>
          )}
          {page === 5 && (
            <>
              {flag('coach', 'Coach recap after games')}
              {flag('reviews', 'Game review reminders')}
              {flag('narrate', 'Spoken coach cues · puzzles and game end', false)}
              {flag('skills', 'Highlight skills in practice')}
              {flag('autosave', 'Save finished coach games to history')}
              <h4>Puzzles</h4>
              {puzzles}
              <p>Default review coach</p>
              {guides.map((g, i) => (
                <button className="labRow" key={i} aria-pressed={i === coach} onClick={() => choose(i)}>
                  {g.name} · {g.style}
                </button>
              ))}
            </>
          )}
          {page === 6 && (
            <>
              <p>In-app notifications</p>
              {flag('dailyNotice', 'Daily puzzle reminders')}
              {flag('reviews', 'Game review reminders')}
              {flag('moves', 'Daily moves in open rooms')}
              {flag('streakNotice', 'Streak reminders')}
              {flag('league', 'League progress')}
              <small>Check Notifications from the sidebar. Email and mobile delivery are unavailable.</small>
            </>
          )}
          {page === 7 && (
            <>
              <Membership user={user} />
              <h4>Account & security</h4>
              {serviceAuth?<p>Use your Google account to sync progress. Signing in again ends the previous session.</p>:<>
              <p>
                Your sign-in, email, password, two-step verification and device sessions are managed by
                Google.
              </p>
              <a
                className="smallBtn"
                href="https://myaccount.google.com/personal-info"
                target="_blank"
                rel="noreferrer"
              >
                Contact information
              </a>
              <a
                className="smallBtn"
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noreferrer"
              >
                Security & device sessions
              </a></>}
            </>
          )}
          {page === 8 && <Plans user={user} login={login} />}
          {page === 9 && (
            <>
              <label>
                Navigation & puzzle instructions
                <select
                  value={p.lang ?? 'en'}
                  onChange={(e) => patch({ lang: e.target.value as Prefs['lang'] })}
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी</option>
                </select>
              </label>
              {flag('bilingual', 'Also show other language in puzzle goals', false)}
              {toggle('Reduce motion', !!p.reduced, (reduced) => patch({ reduced }))}
              {toggle('Play sounds', enabled, (v) => {
                mute(v)
                setSound(v)
              })}
              {flag('voice', 'Voice control', false)}
              <small>
                In a game, press Space with the board unfocused and say “e2 e4” in English. Confirm the
                recognized move. Requires browser speech recognition, which may send audio to your browser
                provider.
              </small>
              {general}
            </>
          )}
        </div>
        {page === 0 && (
          <div className="prefPreview">
            <Board {...p} bottom="w" fen={DEFAULT_POSITION} />
            <b>
              {p.theme === 'custom'
                ? (palettes.find((a) => a[1] === p.lightSquare && a[2] === p.darkSquare)?.[0] ?? 'Custom')
                : skins[p.skin??'original']}{' '}
              · {p.pieces ?? 'Soft Staunton'}
            </b>
          </div>
        )}
      </div>
      <div className="prefActions">
        <button className="smallBtn" onClick={cancel}>
          Cancel
        </button>
        <button
          className="primary"
          onClick={() => {
            save('guide', coach)
            commit(p, enabled, vol)
          }}
        >
          Save changes
        </button>
      </div>
    </Modal>
  )
}
