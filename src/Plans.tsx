import { useState } from 'react'
import {
  Star,
  Crown,
  Check,
  Gamepad2,
  GraduationCap,
  Bot,
  ShieldCheck,
  ChartColumn,
  BookOpen,
  MessagesSquare,
  Puzzle,
  UserRound,
} from 'lucide-react'
import { hosted, SignIn, accountRequest, type Account } from './Account'
export const plans = ['Free', 'Gold', 'Diamond'] as const
type Tier = (typeof plans)[number]
export function Jewel({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 40 36" fill="none">
      <path fill="#17a8e6" d="M0 11 8 1H32L40 11 20 35Z" />
      <path fill="#acf2ff" d="M0 11 8 1 13 11ZM13 11 20 1 27 11Z" />
      <path fill="#59dcff" d="M8 1H20L13 11ZM20 1H32L27 11ZM0 11H13L20 35Z" />
      <path fill="#087cc7" d="M27 11H40L20 35Z" />
      <path fill="#d2faff" d="M32 1 40 11H27Z" />
    </svg>
  )
}
export function Badge({ tier, size = 17, sample=false }: { tier?: Tier; size?: number; sample?:boolean }) {
  if (!tier) return null
  if (tier === 'Free')
    return (
      <span className="planIcon">
        <UserRound size={size} />
      </span>
    )
  const Icon = tier === 'Gold' ? Star : Jewel
  return (
    <span title={sample?tier:tier + ' · Active member'} aria-hidden={sample} aria-label={sample?undefined:tier + ' member'} className={'planIcon ' + tier}>
      <Icon size={size} fill="currentColor" />
    </span>
  )
}
const rows = [
  ['Online & bot games', Gamepad2, 0],
  ['Puzzles & lessons', Puzzle, 0],
  ['Study & game review', BookOpen, 0],
  ['Arena duels', Bot, 0],
  ['Extended opening practice', BookOpen, 1],
  ['Member badge', Star, 1],
  ['Regal & Glacier pieces', Crown, 1],
  ['Endgame Laboratory', GraduationCap, 1],
  ['Bot Blind Test', UserRound, 1],

  ['Champions League', ShieldCheck, 2],

  ['Multiple live rooms', Jewel, 2],
] as const
export function requiredTier(tab: string) {
  const level = rows.find(([label]) => label === tab)?.[2] ?? 0
  return plans[level]
}
export function Plans({ user, login }: { user?: Account; login?: (a: Account) => void }) {
  const trial = user?.trial,
    active = trial && trial.until > Date.now() ? trial.plan : undefined
  if (!hosted)
    return (
      <div className="plans">
        <h3>Offline edition</h3>
        <p>
          All local training tools and piece collections are included. Online rooms and membership previews
          require the website.
        </p>
        <strong>Knightly · Created by Ilya</strong>
      </div>
    )
  return (
    <div className="plans">
      <div className="row between">
        <strong>
          <Badge tier={active} /> {active ? active + ' membership' : 'Free membership'}
        </strong>
      </div>
      <p>
        {user?.owner
          ? 'Owner access · All features included.'
          : user?.permanent
            ? 'Permanent Diamond membership.'
            : active
              ? 'Gift valid until ' + new Date(trial!.until).toLocaleDateString()
              : 'Gold and Diamond are available by owner gift only. There is no automatic trial.'}{' '}
        No payment required.
      </p>
      {!user && <SignIn />}
      <div className="planScroll">
        <table>
          <thead>
            <tr>
              <th>Included</th>
              {plans.map((p, i) => (
                <th key={p}>
                  <Badge sample tier={p} size={i === 2 ? 38 : 26} />
                  {i === 2 && <small>All features</small>}
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, Icon, min]) => (
              <tr key={label}>
                <th>
                  <Icon size={16} /> {label}
                </th>
                {plans.map((p, i) => (
                  <td key={p}>
                    {i >= min ? <Check aria-label="Included" size={18} strokeWidth={3} /> : '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th>Membership</th>
              {plans.map((p) => (
                <td key={p}>
                  {p === 'Free' ? (
                    <strong>{active ? 'Always free' : 'Current'}</strong>
                  ) : (
                    <small>{p === active ? 'Current' : 'By gift'}</small>
                  )}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>

      <details>
        <summary>Billing history & payment information</summary>
        <p>No charges, receipts or saved payment methods. Memberships are gifted.</p>
        {trial && !user?.permanent && (
          <p>
            Last plan · {trial.plan} · {active ? 'Ends' : 'Ended'} {new Date(trial.until).toLocaleString()}
          </p>
        )}
      </details>
    </div>
  )
}
