import { useState } from 'react'
import { CopyBtn, Sheet, errMsg, fmtSats, shortUrl } from './kit.jsx'
import { encodeEmoji } from '../lib/emoji.js'
import { giftLink } from '../lib/gift.js'

const META = {
  'ln-in': { icon: '⚡', label: 'Received via Lightning', sign: '+' },
  'ecash-in': { icon: '🌰', label: 'Claimed ecash', sign: '+' },
  restore: { icon: '🌱', label: 'Restored from seed', sign: '+' },
  'ecash-out': { icon: '🎁', label: 'Sent ecash', sign: '−' },
  'ln-out': { icon: '⚡', label: 'Paid via Lightning', sign: '−' },
  fee: { icon: '🪙', label: 'Mint fee', sign: '−' },
  'sync-in': { icon: '🔄', label: 'Received on another device', sign: '+' },
  'sync-out': { icon: '🔄', label: 'Spent on another device', sign: '−' },
}

function when(ts) {
  const d = new Date(ts)
  const diff = (Date.now() - ts) / 1000
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)} min ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
}

// A token received offline that this device hasn't managed to claim yet.
function ParkedToken({ w, h, toast }) {
  const [busy, setBusy] = useState(false)
  const p = w.state.parked.find((x) => x.id === h.parkedId)
  if (!p) return null
  return (
    <>
      {p.lastError && (
        <small className="error">
          Last try{p.tries > 1 ? ` (${p.tries} so far)` : ''}: {p.lastError}
        </small>
      )}
      <div className="row small">
        <button
          className="btn tiny primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              const r = await w.actions.claimParked(p)
              toast(r === 'CLAIMED' ? `+${fmtSats(p.amount)} sats claimed 🌰` : r === 'FAILED' ? 'Couldn’t claim it: already spent or not yours' : 'Already trying…')
            } catch (e) {
              toast(errMsg(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? 'Claiming…' : 'Claim now'}
        </button>
        <CopyBtn text={p.token} className="btn tiny">
          Copy token
        </CopyBtn>
        <button
          className="btn tiny ghost"
          onClick={() => {
            if (confirm('Stop trying to claim this token on this device? Copy it first if you want to claim it somewhere else.')) w.actions.forgetParked(p.id)
          }}
        >
          Forget
        </button>
      </div>
    </>
  )
}

function SentToken({ w, h, toast }) {
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  if (h.reclaimed) return <span className="pill">reclaimed</span>
  return (
    <div className="row small">
      <CopyBtn text={h.token} className="btn tiny">
        Copy token
      </CopyBtn>
      <CopyBtn text={encodeEmoji(h.token)} className="btn tiny">
        Copy 🥜
      </CopyBtn>
      <CopyBtn text={giftLink(h.token)} className="btn tiny">
        Copy 🎁 link
      </CopyBtn>
      <button
        className="btn tiny ghost"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            const spent = await w.actions.isTokenSpent(h.token)
            setStatus(spent ? 'claimed' : 'unclaimed')
          } catch (e) {
            setStatus(errMsg(e))
          } finally {
            setBusy(false)
          }
        }}
      >
        Claimed yet?
      </button>
      {status === 'unclaimed' && (
        <button
          className="btn tiny primary"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await w.actions.reclaim(h)
              toast('Back in the jar 🌰')
            } catch (e) {
              setStatus(errMsg(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          Reclaim
        </button>
      )}
      {status && <span className="pill">{status}</span>}
    </div>
  )
}

export default function HistorySheet({ w, onClose, toast }) {
  const list = w.state.history
  return (
    <Sheet title="History" emoji="📜" onClose={onClose}>
      {list.length === 0 ? (
        <div className="empty">
          <div className="empty-art">🫙</div>
          <p>Nothing here yet. Receive your first acorns!</p>
        </div>
      ) : (
        <ul className="history">
          {list.map((h) => {
            const m = META[h.type]
            return (
              <li key={h.id} className={m.sign === '+' ? 'in' : 'out'}>
                <span className="h-icon">{m.icon}</span>
                <div className="h-main">
                  <b>
                    {m.label}
                    {h.to ? ` to ${h.to}` : ''}
                  </b>
                  <small>
                    {when(h.ts)} · {shortUrl(h.mint)}
                    {h.fee ? ` · fee ${fmtSats(h.fee)}` : ''}
                    {h.offline ? ' · 📴 offline' : ''}
                    {h.delivered ? ' · ✓ delivered' : ''}
                    {h.pending ? (h.parkedId ? ' · 📴 received offline, waiting to claim' : ' · ⏳ awaiting confirmation') : ''}
                    {h.failed ? (h.type === 'ecash-in' ? ' · ❌ couldn’t claim it (already spent or not yours)' : ' · ❌ failed, acorns returned') : ''}
                  </small>
                  {h.memo && <small className="memo">“{h.memo}”</small>}
                  {h.type === 'ecash-out' && h.token && <SentToken w={w} h={h} toast={toast} />}
                  {h.pending && h.parkedId && <ParkedToken w={w} h={h} toast={toast} />}
                </div>
                <span className="h-amt">
                  {m.sign}
                  {fmtSats(h.amount)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Sheet>
  )
}
