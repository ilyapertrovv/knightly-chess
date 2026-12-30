import {Counter} from './Motion'
import { clocks, read, type Match, type Line } from './game'
import type { Report } from './Reports'
import { Badge } from './Plans'
import type { Prefs } from './players'
import {
  Timer,
  Zap,
  Rocket,
  CalendarDays,
  Clock3,
  Hourglass,
  UserRound,
} from 'lucide-react'
export function StatsHeader({
  prefs,
  profile,
}: {
  prefs: Prefs
  profile?: () => void
}) {
  return (
    <div className="playerBanner">
      {prefs.avatar ? (
        <img loading="lazy" decoding="async" width="40" height="40" alt="" src={prefs.avatar} />
      ) : (
        <span className="cardPortrait">
          <UserRound size={47} />
        </span>
      )}
      <div>
        <h2>
          {prefs.details?.Username || prefs.name} <Badge tier={prefs.tier} />
        </h2>
        <span>
          {prefs.elo != null ? prefs.elo + ' Knightly Elo' : 'Local profile'}
        </span>
        {prefs.details?.Status && <small>{prefs.details.Status}</small>}
      </div>
      {profile && (
        <button
          className="smallBtn"
          style={{ marginLeft: 'auto' }}
          onClick={profile}
        >
          Profile
        </button>
      )}
    </div>
  )
}
const metrics = ['opening', 'middle', 'endgame', 'tactics', 'strategy'] as const
const labels = ['Opening', 'Middlegame', 'Endgame', 'Tactics', 'Strategy']
const kinds = ['Bullet', 'Blitz', 'Rapid', 'Classical', 'Daily', 'Practice']
const icons = [Rocket, Zap, Timer, Clock3, CalendarDays, Hourglass]
export function StatTable({
  games,
  formats,
  kind,
  format,
  review,
}: {
  games: Match[]
  formats: Match[]
  kind: string
  format: (v: string) => void
  review: (g: Line) => void
}) {
  const entries = formats.map((g) => ({
    g,
    r: read<Report | null>('report-' + g.id, null),
  }))
  const view = entries.filter((e) => games.includes(e.g))
  function score(list: typeof entries, key: (typeof metrics)[number]) {
    let sum = 0,
      count = 0
    for (const { r } of list) {
      const v = r?.[key],
        n = r?.counts?.[key] || 0
      if (v != null && n) {
        sum += v * n
        count += n
      }
    }
    return { count, value: count ? Math.round(sum / count) : null }
  }
  const reviewed = view.filter((e) => e.r?.counts)
  const missing = view.find((e) => !e.r?.counts)
  const rates = view.filter((e) => e.g.ratingChange?.counted)
  const change = rates.reduce((n, e) => n + (e.g.ratingChange?.delta || 0), 0)
  const won = games.filter(
    (g) => g.result === (g.side === 'w' ? '1-0' : '0-1'),
  ).length
  const drawn = games.filter((g) => g.result === '1/2-1/2').length
  return (
    <>
      <div className="statHeadline">
        {[
          games.length,
          won,
          drawn,
          games.length - won - drawn,
          rates.length ? (change > 0 ? '+' : '') + change : '—',
        ].map((v, i) => (
          <div key={i}>
            <Counter value={v} />
            <small>{['Games', 'Wins', 'Draws', 'Losses', 'Elo ±'][i]}</small>
          </div>
        ))}
      </div>
      <div className="tableScroll">
        <table className="formatStats">
          <thead>
            <tr>
              <th>Format</th>
              <th>Games</th>
              <th>Elo ±</th>
              {labels.map((v) => (
                <th key={v}>{v}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {kinds.map((v, i) => {
              const list = entries.filter(
                  (e) => clocks[e.g.config.time]?.kind === v,
                ),
                Icon = icons[i]
              const rated = list.filter((e) => e.g.ratingChange?.counted)
              const delta = rated.reduce(
                (n, e) => n + (e.g.ratingChange?.delta || 0),
                0,
              )
              if (i >= 3 && !list.length && v !== kind) return null
              return (
                <tr key={v} className={kind === v ? 'selectedFormat' : ''}>
                  <th>
                    <button
                      onClick={() => format(kind === v ? 'All stats' : v)}
                    >
                      <Icon size={16} /> {v}
                    </button>
                  </th>
                  <td>{list.length}</td>
                  <td>{rated.length ? (delta > 0 ? '+' : '') + delta : '—'}</td>
                  {metrics.map((k) => {
                    const { count, value } = score(list, k)
                    return (
                      <td key={k} title={count + ' moves'}>
                        {value == null ? '—' : value + '%'}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <h3>{kind} · Move accuracy</h3>
      <small>
        {reviewed.length} of {games.length} saved games reviewed · Up to 50
        recent games
      </small>
      <div className="statPhases">
        {metrics.map((k, i) => {
          const { value, count } = score(view, k)
          return (
            <div key={k}>
              <span>{labels[i]}</span>
              <div>
                <i style={{ width: (value ?? 0) + '%' }} />
              </div>
              <strong>{value == null ? '—' : value + '%'}</strong>
              <small>{count} moves</small>
            </div>
          )
        })}
      </div>
      {reviewed.length > 0 && (
        <div className="statGrades">
          {[
            'Brilliant',
            'Best',
            'Excellent',
            'Good',
            'Inaccuracy',
            'Mistake',
            'Blunder',
            'Checkmate',
          ].map((name) => (
            <span key={name}>
              {name}{' '}
              <b>
                {reviewed.reduce((n, e) => n + (e.r?.grades?.[name] || 0), 0)}
              </b>
            </span>
          ))}
        </div>
      )}
      <ReviewTrend items={reviewed} review={review} />
      {missing && (
        <button className="smallBtn" onClick={() => review(missing.g)}>
          Review next game · {new Date(missing.g.id).toLocaleDateString()}
        </button>
      )}
      <details>
        <summary>How these stats work</summary>
        <p>
          Opening covers the first ten moves per side. Endgame starts when at
          most four queens, rooks, bishops or knights remain in total. Other
          moves are middlegame. Tactics include played or suggested captures and
          checks. Strategy covers quiet middlegame decisions. These categories
          can overlap.
        </p>
        <p>
          Phase accuracy is weighted by reviewed moves. Recent accuracy gives
          each game equal weight. The change compares two equal groups of up to
          five games in percentage points (pp). A dash means there is no sample.
          Let Game Review finish to include a game or update an older review.
          Elo changes come from rated matchmaking only. Knightly uses one rating
          across clocks.
        </p>
      </details>
    </>
  )
}

function ReviewTrend({
  items,
  review,
}: {
  items: { g: Match; r: Report | null }[]
  review: (g: Line) => void
}) {
  const recent = items
    .flatMap(({ g, r }) => (r && Number.isFinite(r.accuracy) ? [{ g, r }] : []))
    .sort((a, b) => b.g.id - a.g.id)
    .slice(0, 10)
  if (!recent.length) return null
  const size = Math.min(5, Math.floor(recent.length / 2))
  const mean = (start: number) =>
    Math.round(
      recent
        .slice(start, start + size)
        .reduce((sum, item) => sum + item.r.accuracy, 0) / size,
    )
  const diff = size ? mean(0) - mean(size) : 0
  const issues = (r: Report) =>
    ['Inaccuracy', 'Mistake', 'Blunder'].reduce(
      (n, k) => n + (r.grades?.[k] ?? 0),
      0,
    )
  const target = recent
    .filter(({ r }) => issues(r))
    .sort((a, b) => issues(b.r) - issues(a.r))[0]
  return (
    <section className="reviewTrend">
      <h3>Recent accuracy</h3>
      <small>
        {size
          ? 'Last ' +
            size +
            (size === 1 ? ' game' : ' games') +
            ' averaged ' +
            mean(0) +
            '% · ' +
            (diff > 0 ? '+' : '') +
            diff +
            ' pp vs previous ' +
            size
          : 'Review one more game to see a change.'}
      </small>
      <div className="reviewBars">
        {[...recent].reverse().map(({ g, r }) => {
          const label =
            new Date(g.id).toLocaleDateString() +
            ' · ' +
            g.players.w +
            ' vs ' +
            g.players.b +
            ' · ' +
            r.accuracy +
            '% accuracy'
          return (
            <button
              key={g.id}
              title={label}
              aria-label={label}
              onClick={() => review(g)}
            >
              <b>{r.accuracy}%</b>
              <span>
                <i style={{ height: r.accuracy + '%' }} />
              </span>
            </button>
          )
        })}
      </div>
      <small>Oldest to newest · Select a bar to review that game.</small>
      {target && (
        <button className="smallBtn" onClick={() => review(target.g)}>
          Review {issues(target.r)} flagged{' '}
          {issues(target.r) === 1 ? 'move' : 'moves'} vs{' '}
          {target.g.players[target.g.side === 'w' ? 'b' : 'w']}
        </button>
      )}
    </section>
  )
}
