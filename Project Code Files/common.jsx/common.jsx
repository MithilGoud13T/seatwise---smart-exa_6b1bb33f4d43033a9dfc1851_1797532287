import React, { useRef, useEffect, useState } from 'react'
import {
  X,
  Search,
  TriangleAlert,
  LockKeyhole,
  ArrowRight,
  Download,
  CalendarDays,
  MapPin,
  Armchair,
  Ticket,
} from 'lucide-react'
export const roleName = { admin: 'Super Admin', officer: 'Officer', student: 'Student' }
export async function api(path, body, method = body ? 'POST' : 'GET') {
  const response = await fetch('/api/' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  if (response.status === 204) return
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Server unavailable. Try again.' }))
    if (response.status === 401 && path !== 'auth/login') window.dispatchEvent(new Event('expired'))
    throw new Error(error.error || 'Could not complete the request.')
  }
  return response.json()
}
export const label = (s) => String.fromCharCode(65 + s.row) + (s.col + 1)
export const byId = (data, id) => data?.find((item) => item._id === id)
export const unique = (arr) => [...new Set(arr)].sort()
export const matches = (str, q) => str.toLowerCase().includes(q.trim().toLowerCase())
export const when = (date, format = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(date).toLocaleString('en-IN', { ...format, timeZone: 'Asia/Kolkata' })
export const clock = (t) => when(t, { hour: '2-digit', minute: '2-digit' }).toUpperCase()
export const period = (e) =>
  clock(e.start) + ' – ' + (when(e.start) !== when(e.end) ? when(e.end) + ' ' : '') + clock(e.end)
export const local = (t) => new Date(Date.parse(t) + 19800000).toISOString().slice(0, 16)
export const iso = (t) => new Date(t + ':00+05:30').toISOString()
export function Brand() {
  return (
    <div className="brand">
      <svg width="34" height="34" viewBox="0 0 36 36" aria-hidden="true">
        <rect width="36" height="36" rx="10" fill="#345DF5" />
        <g fill="white">
          <rect x="8" y="8" width="8" height="8" rx="2.5" />
          <rect x="20" y="8" width="8" height="8" rx="2.5" opacity=".65" />
          <rect x="8" y="20" width="8" height="8" rx="2.5" opacity=".65" />
        </g>
        <path
          d="m19 24 3.5 3.5 6-7"
          stroke="white"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
      SeatWise
    </div>
  )
}
export function SearchBox({ value, set, placeholder = 'Search…' }) {
  return (
    <div className="search">
      <Search size={17} />
      <input
        aria-label={placeholder}
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </div>
  )
}
export function Badge({ children }) {
  return (
    <span className={'badge ' + children}>
      {children === 'Published' ? <LockKeyhole size={12} /> : <i />}
      {children}
    </span>
  )
}
export function Empty({ children }) {
  return <div className="empty">{children}</div>
}
export function ErrorBox({ error }) {
  return error ? (
    <div className="error" role="alert">
      <TriangleAlert size={17} />
      {error}
    </div>
  ) : null
}
export function Dialog({ title, children, close, wide = false }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="row dialogtitle">
        <h2>{title}</h2>
        <button type="button" className="icon" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function AssignmentList({ rows }) {
  return (
    <div className="stack">
      {rows.length === 0 && <Empty>No exams found.</Empty>}
      {rows.map((e, i) => (
        <div className="assignment card" key={i}>
          <div>
            <small>{e.code}</small>
            <h3>{e.name}</h3>
            <p>
              <CalendarDays />
              {when(e.start)} · {period(e)} IST
            </p>
            {e.seat && (
              <p>
                <MapPin />
                {e.building} · {e.floor} · {e.hall}
              </p>
            )}
          </div>
          {e.seat ? (
            <div className="seatnumber">
              <Armchair size={20} />
              Seat <b>{e.seat}</b>
            </div>
          ) : (
            <span className="badge Scheduled">Seat pending</span>
          )}
        </div>
      ))}
    </div>
  )
}
export function DownloadLinks({ exam }) {
  return (
    <div className="actions">
      {['pdf', 'csv', 'xlsx'].map((f) => (
        <a key={f} className="btn small" href={'/api/exams/' + exam._id + '/export/' + f} download>
          <Download />
          {f.toUpperCase()}
        </a>
      ))}
    </div>
  )
}
export function StudentHome({ data }) {
  const { student, entries } = data
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>My timetable</h1>
          <p>
            {student.name} · {student.roll} · {student.department} · Semester {student.semester}
          </p>
        </div>
        <div className="actions">
          {entries.length > 0 && (
            <a className="btn" href="/api/student/timetable.csv" download>
              <Download />
              Timetable CSV
            </a>
          )}
          {entries.some((e) => e.seat) && (
            <a className="btn primary" href="/api/student/ticket.pdf" download>
              <Ticket />
              Download hall ticket
            </a>
          )}
        </div>
      </div>
      <p className="hint">
        Your hall ticket includes published seats. Pending seats will appear once the officer
        publishes the plan.
      </p>
      <AssignmentList rows={entries} />
    </>
  )
}
export function Password({ close, logout }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api('auth/password', Object.fromEntries(new FormData(e.target)))
      logout()
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <Dialog title="Change password" close={close}>
      <form onSubmit={submit} className="stack">
        <label>
          Current password
          <input type="password" name="current" required autoComplete="current-password" />
        </label>
        <label>
          New password
          <input
            type="password"
            name="password"
            required
            autoComplete="new-password"
            minLength={10}
            placeholder="At least 10 characters"
          />
        </label>
        <ErrorBox error={error} />
        <button className="primary" disabled={busy}>
          Save and sign out <ArrowRight />
        </button>
      </form>
    </Dialog>
  )
}

export const usableSeats = (hall) => hall.rows * hall.cols - (hall.blocked?.length || 0)
