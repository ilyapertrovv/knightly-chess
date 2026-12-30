import { Flair, FlairPicker } from './Flair'
import { Badge, Jewel } from './Plans'
import type { Account } from './Account'
import { useState } from 'react'
import { read, save } from './game'
import type { Prefs } from './players'
const fields = ['First name', 'Last name', 'Location', 'Country', 'Language', 'Timezone', 'OTB rating']
export function Profile({
  prefs,
  account,
  commit,
  close,
}: {
  account?: Account
  prefs: Prefs
  commit: (p: Prefs) => Promise<void>
  close: () => void
}) {
  const [draft, edit] = useState(prefs),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)

  const details = draft.details ?? {}
  const [joined] = useState(() => {
    const key = 'joinDate',
      date = read(key, new Date().toLocaleDateString())
    save(key, date)
    return date
  })
  function put(k: string, v: string) {
    edit((p) => ({ ...p, details: { ...p.details, [k]: v } }))
  }
  async function upload(file: File) {
    fail('')
    wait(true)
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5000000) throw Error()
      const image = await createImageBitmap(file)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 160
      const size = Math.min(image.width, image.height)
      canvas
        .getContext('2d')!
        .drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 160, 160)
      image.close()
      let avatar=canvas.toDataURL('image/webp',0.84)
      if(!avatar.startsWith('data:image/webp;'))avatar=canvas.toDataURL('image/jpeg',0.85)
      edit((p) => ({ ...p, avatar }))
    } catch {
      fail('Use a PNG, JPEG or WebP under 5 MB.')
    } finally {
      wait(false)
    }
  }
  return (
    <form
      className="editProfile"
      onSubmit={async (e) => {
        e.preventDefault()
        wait(true)
        fail('')
        try {
          await commit({ ...draft, name: draft.name.trim() || 'You' })
          close()
        } catch (e) {
          fail(e instanceof Error ? e.message : 'Please try again.')
        } finally {
          wait(false)
        }
      }}
    >
      <div className="row identityPreview">
        {!draft.avatar && <span className="avatarInitial">{draft.name.trim()[0]?.toUpperCase() || '♞'}</span>}
        {draft.avatar && <img loading="lazy" decoding="async" width="40" height="40" className="userImage" alt="Avatar preview" src={draft.avatar} />}
        <b>
          {draft.name} {draft.flair && <Flair symbol={draft.symbol} />}
          {prefs.flags?.badges !== false && <Badge tier={prefs.tier} />}
          <small>{details.Username ? '@' + details.Username : 'Choose a username'}</small>
        </b>
        <label className="smallBtn">
          Upload avatar
          <input
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              if (e.target.files?.[0]) upload(e.target.files[0])
            }}
          />
        </label>
        {draft.avatar && (
          <button type="button" onClick={() => edit({ ...draft, avatar: undefined })}>
            Remove
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <label>
        Username
        <input
          type="text"
          placeholder="your_name"
          autoComplete="username"
          required={!!account}
          minLength={3}
          maxLength={20}
          pattern="[A-Za-z0-9_]{3,20}"
          title="3–20 letters, numbers or underscores"
          value={details.Username ?? ''}
          onChange={(e) => put('Username', e.target.value)}
        />
      </label>
      <label>
        Display name
        <input
          type="text"
          name="name"
          maxLength={22}
          value={draft.name}
          onChange={(e) => edit({ ...draft, name: e.target.value })}
        />
      </label>
      <label>
        Status · {details.Status?.length ?? 0}/50
        <input
          type="text"
          maxLength={50}
          value={details.Status ?? ''}
          onChange={(e) => put('Status', e.target.value)}
        />
      </label>
      <label className="switch">
        Show my flair
        <input
          type="checkbox"
          checked={!!draft.flair}
          onChange={(e) => edit({ ...draft, flair: e.target.checked })}
        />
      </label>
      {draft.flair && <FlairPicker symbol={draft.symbol} select={(symbol) => edit({ ...draft, symbol })} />}
      <details>
        <summary>Details</summary>
        <p>
          {account?.profile
            ? 'Member since ' + new Date(account.profile.joined).toLocaleDateString()
            : 'Local profile since ' + joined}
        </p>
        <div className="detailGrid">
          {fields.map((k) => (
            <label key={k}>
              {k}
              <input
                type="text"
                maxLength={70}
                value={details[k] ?? ''}
                onChange={(e) => put(k, e.target.value)}
              />
            </label>
          ))}
        </div>
        <label>
          About me
          <textarea
            maxLength={600}
            value={details.About ?? ''}
            onChange={(e) => put('About', e.target.value)}
          />
        </label>
      </details>
      <p>
        {account
          ? 'Username, display name, flair and status sync with your account. Games and training use cloud backup. Your photo and additional profile details stay on this device.'
          : 'Your profile is saved in this browser.'}{' '}
        {account && 'Usernames are display labels and may be shared by multiple players.'}
      </p>
      <div className="actions">
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button disabled={busy} className="primary">
          {busy ? 'Saving…' : account && !account.profile ? 'Create profile' : 'Save profile'}
        </button>
      </div>
    </form>
  )
}
