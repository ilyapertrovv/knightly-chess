import {authRequest,GoogleAccount,serviceAuth} from './Google'
declare const __HOSTED_SITE__: boolean
export const hosted = typeof __HOSTED_SITE__ !== 'undefined' && __HOSTED_SITE__
import { useEffect, useState } from 'react'
import {
  getSettings,
  getUser,
  handleAuthCallback,
  logout,
  oauthLogin,
  updateUser,
  type User,
} from '@netlify/identity'
let googleReady = false
let failed = false
let provider: Promise<boolean> | undefined
function googleEnabled() {
  return (provider ??= getSettings()
    .then((s) => s.providers.google === true)
    .catch(() => false))
}
export function SignIn(){return serviceAuth?<GoogleAccount/>:<GoogleLogin/>}
function GoogleLogin() {
  const [enabled, setEnabled] = useState<boolean|null>(googleReady ? true : null)
  const [error, setError] = useState(failed)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!hosted) return
    let active=true
    const timer=setTimeout(()=>{active=false;setEnabled(false)},12000)
  void googleEnabled().then((on) => {
      if(!active)return
      clearTimeout(timer)
      googleReady=on
      setEnabled(on)
    })
    return ()=>{active=false;clearTimeout(timer)}
  }, [attempt])
  if (enabled===null) return <small role="status">Checking Google sign-in…</small>
  if (!enabled)
    return (
      <div className="googleEntry">
        <small className="pendingLogin">Google sign-in is unavailable. Guest saves stay on this device.</small>
        <button className="smallBtn" type="button" onClick={()=>{provider=undefined;setEnabled(null);retry(n=>n+1)}}>Retry Google sign-in</button>
      </div>
    )
  return (
    <div className="googleEntry">
      <button
        type="button"
        className="signInLink"
        onClick={() => {
          try {
            oauthLogin('google')
          } catch (e) {
            if (!(e instanceof Error && e.message === 'Redirecting to OAuth provider')) setError(true)
          }
        }}
      >
        Continue with Google
      </button>
      {error && <small role="alert">Sign-in didn’t finish. Try again or keep playing as a guest.</small>}
    </div>
  )
}
export function SignOut() {
  const [error, setError] = useState(false)
  return (
    <button
      type="button"
      className="identityOut"
      onClick={async () => {
        try {
          if(serviceAuth)await authRequest('logout')
          else await logout()
          location.replace('/')
        } catch {
          setError(true)
        }
      }}
    >
      {error ? 'Retry sign out' : 'Sign out'}
    </button>
  )
}
import type { Prefs } from './players'
export async function cloud(subject: string, action: string, fields = {},signal?:AbortSignal) {
  const response = await fetch('/.netlify/functions/knightly', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...fields, subject, action }),
    signal: signal?AbortSignal.any([signal,AbortSignal.timeout(12000)]):AbortSignal.timeout(12000),
  }).catch(() => null)
  const result = await response?.json().catch(() => null)
  if (!response?.ok || !result) throw Error(result?.error || 'Cloud offline · Saved on this device')
  return result
}
export type Account = {
  access?: Record<string,boolean>
  email?:string
  elo?: number
  level?: string
  coach?: string
  warning?: string
  reason?: string
  award?: string
  ban?: number
  accessError?: string
  owner?: boolean
  permanent?: boolean
  trial?: { plan: 'Gold' | 'Diamond'; until: number }
  name: string
  subject: string
  profile: null | {
    username: string
    name: string
    avatar: string | null
    status: string
    flair: boolean
    symbol?: string
    joined: number
  }
}
function fromUser(u: User): Account {
  const p = u.userMetadata?.knightly as Record<string, unknown> | undefined
  const name = typeof p?.name === 'string' ? p.name.slice(0, 22) : 'Player'
  return {
    subject: u.id,email:u.email,
    name,
    profile:
      p && typeof p.username === 'string' && /^[a-z0-9_]{3,20}$/i.test(p.username)
        ? {
            username: p.username,
            name,
            status: typeof p.status === 'string' ? p.status.slice(0, 50) : '',
            avatar: null,
            flair: p.flair === true,
            symbol: typeof p.symbol === 'string' ? p.symbol.slice(0, 16) : undefined,
            joined: Date.parse(u.createdAt || '') || Date.now(),
          }
        : null,
  }
}
export async function accountRequest(
  action: string,
  _fields: Record<string, unknown> = {},
): Promise<{ local?: boolean; user?: Account }> {
  if (action !== 'session') throw Error('Membership upgrades are unavailable.')
  if (!hosted) return { local: true }
  if(serviceAuth){
    if(!navigator.onLine)return {local:true}
    let current
    try{current=(await authRequest('me')).user}
    catch{if(!navigator.onLine)return {local:true};throw Error('Unable to verify this session. Check your connection and retry.')}
    if(!current)return {local:true}
    return {user:{...fromUser(current),...await cloud(current.id,'session')}}
  }
  void googleEnabled()
  const callback =
    /^#(?:.*&)?(?:access_token|confirmation_token|invite_token|recovery_token|email_change_token|error)=/.test(
      location.hash,
    )
  try {
    const result = await handleAuthCallback()
    if (callback && !result?.user) failed = true
    const current = result?.user ?? (await getUser())
    if (!current) return { local: true }
    const permissions = await cloud(current.id, 'session').catch((e) => ({ accessError: e.message }))
    return { user: { ...fromUser(current), ...permissions } }
  } catch {
    failed = true
    return { local: true }
  } finally {
    if (callback && location.hash) history.replaceState(null, '', location.pathname + location.search)
  }
}
export function mergeProfile(local: Prefs, user?: Account): Prefs {
  const p = user?.profile
  return !p
    ? local
    : {
        ...local,
        name: p.name,
        avatar: local.avatar,
        flair: p.flair,
        symbol: p.symbol ?? local.symbol,
        details: { ...local.details, Username: p.username, Status: p.status },
      }
}
export async function saveAccount(user: Account, p: Prefs) {
  const session = serviceAuth?(await authRequest('me')).user:await getUser()
  if (!session || session.id !== user.subject) throw Error('Your account changed. Reload and sign in again.')
  const username = p.details?.Username?.trim()
  if (!username || !/^[a-z0-9_]{3,20}$/i.test(username))
    throw Error('Use 3–20 letters, numbers or underscores.')
  try {
    const profile={username,name:p.name.slice(0,22),status:(p.details?.Status??'').slice(0,50),flair:!!p.flair,symbol:p.symbol??'♛'}
    const updated=serviceAuth?(await authRequest('profile',{subject:user.subject,profile})).user:await updateUser({data:{knightly:profile}})
    if (updated.id !== user.subject || !fromUser(updated).profile) throw Error()
    return { ...user, ...fromUser(updated) }
  } catch (e) {
    if(serviceAuth&&e instanceof Error)throw e
    throw Error('Could not save your profile. Check your connection and try again.')
  }
}
export function Membership({ user }: { user?: Account }) {
  return (
    <div className="membership">
      <b>{user ? 'Signed in' : hosted ? 'Guest' : 'Personal preview'}</b>
      {user ? <SignOut /> : hosted ? <SignIn /> : <small>Device only</small>}
    </div>
  )
}
