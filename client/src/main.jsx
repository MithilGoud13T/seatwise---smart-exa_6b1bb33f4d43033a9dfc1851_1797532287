import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/dm-sans'
import './styles.css'
import {
  GraduationCap,
  ArrowRight,
  CalendarDays,
  Search,
  ShieldCheck,
  Clock,
  Grid2X2,
  LayoutGrid,
  Building2,
  Users,
  BookOpen,
  History,
  ChartNoAxesColumn,
  LogOut,
  KeyRound,
  RefreshCw,
  Menu,
  X,
  ChevronRight,
  Ticket,
  Check,
} from 'lucide-react'
import {
  api,
  AssignmentList,
  Brand,
  Dialog,
  ErrorBox,
  StudentHome,
  Password,
  roleName,
} from './common'
import HallArt from './HallArt'
import { Dashboard, Exams, Analytics, Activity } from './Dashboard'
import { Records, Editor, Confirm } from './Records'
import Planner from './Planner'

function Public({ demo, login }) {
  const [open, setOpen] = useState(false),
    [error, setError] = useState(''),
    [pending, setPending] = useState(false)
  const [roll, setRoll] = useState(''),
    [rows, setRows] = useState(null),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState('')
  const result = useRef()
  async function submit(e) {
    e.preventDefault()
    setError('')
    setPending(true)
    try {
      if (open) login(await api('auth/login', { email, password }))
      else {
        setRows(await api('lookup', { roll }))
        setTimeout(
          () => result.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }),
          50
        )
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setPending(false)
    }
  }
  function toggle(flag) {
    setError('')
    setOpen(flag)
  }
  return (
    <div className="public">
      <header>
        <div className="bound row">
          <Brand />
          <button onClick={() => toggle(true)} className="primary" disabled={pending}>
            Sign in <ArrowRight />
          </button>
        </div>
      </header>
      <main className="bound">
        <section className="hero">
          <div className="intro">
            <div className="eyebrow">
              <GraduationCap />
              Examination portal
            </div>
            <h1>
              Find your
              <br />
              <em>exam seat.</em>
            </h1>
            <p>Enter your roll number to check your exam time, hall and assigned seat.</p>
            <form className="lookup" onSubmit={submit}>
              <Search />
              <input
                value={roll}
                onChange={(e) => {
                  setRoll(e.target.value.toUpperCase())
                  setRows(null)
                  setError('')
                }}
                placeholder="Enter roll number"
                aria-label="Roll number"
                required
                maxLength={24}
                disabled={pending}
              />
              <button className="primary" disabled={pending}>
                {pending && !open ? 'Checking…' : 'Find seat'}
                <ArrowRight />
              </button>
            </form>
            {demo && (
              <div className="sample">
                Try a sample roll number{' '}
                <button
                  className="link"
                  onClick={() => {
                    setRoll('23CSE001')
                    setRows(null)
                  }}
                >
                  23CSE001
                </button>
              </div>
            )}
            {!open && <ErrorBox error={error} />}
          </div>
          <HallArt />
        </section>
        {rows && (
          <section className="results" ref={result}>
            <div className="row">
              <h2>Published seats · {roll}</h2>
              <button className="icon" aria-label="Close results" onClick={() => setRows(null)}>
                <X />
              </button>
            </div>
            {rows.length ? (
              <AssignmentList rows={rows} />
            ) : (
              <p>
                No published assignments for this roll number. Check your entry or contact the exam
                office.
              </p>
            )}
          </section>
        )}
        <section className="portalrow">
          {[
            [Ticket, 'Student portal', 'View your timetable and download your hall ticket.'],
            [ShieldCheck, 'Staff portal', 'Manage exams, halls and seating plans.'],
          ].map(([Icon, title, text]) => (
            <button key={title} className="entry" disabled={pending} onClick={() => toggle(true)}>
              <span className="tile">
                <Icon />
              </span>
              <span>
                <b>{title}</b>
                <small>{text}</small>
              </span>
              <ChevronRight />
            </button>
          ))}
        </section>
      </main>
      <footer className="bound row">
        <span>SeatWise · Examination services</span>
        <span>
          <Clock />
          All times in IST
        </span>
      </footer>
      {open && (
        <Dialog title="Sign in to SeatWise" close={() => toggle(false)}>
          <form className="stack" onSubmit={submit}>
            <label>
              Email address
              <input
                type="email"
                autoComplete="username"
                required
                placeholder="you@college.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <input
                type="password"
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <ErrorBox error={error} />
            <button className="primary" disabled={pending}>
              {pending ? 'Signing in…' : 'Sign in'}
              <ArrowRight />
            </button>
            {demo && (
              <div className="demo">
                <b>Local demo</b>
                <p>Choose an account to fill in the sign-in form.</p>
                <div className="actions">
                  {Object.keys(roleName).map((role) => (
                    <button
                      key={role}
                      className="small"
                      type="button"
                      onClick={() => {
                        setEmail(role + '@seatwise.test')
                        setPassword('SeatWise!26')
                        setError('')
                      }}
                    >
                      {roleName[role]}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        </Dialog>
      )}
    </div>
  )
}
const menus = [
  [
    'Overview',
    [
      ['dashboard', 'Dashboard', LayoutGrid],
      ['exams', 'Examinations', CalendarDays],
      ['planner', 'Seat planner', Grid2X2],
    ],
  ],
  [
    'Management',
    [
      ['students', 'Students', Users],
      ['subjects', 'Subjects', BookOpen],
      ['halls', 'Campus & halls', Building2],
      ['users', 'Accounts', ShieldCheck],
    ],
  ],
  [
    'Insights',
    [
      ['reports', 'Reports', ChartNoAxesColumn],
      ['audit', 'Audit log', History],
    ],
  ],
]
const studentMenus = [['Student', [['timetable', 'My timetable', CalendarDays]]]]
const allKeys = [
  'students',
  'subjects',
  'buildings',
  'floors',
  'halls',
  'exams',
  'reports',
  'audit',
]
function Workspace({ user, demo, logout }) {
  const isStudent = user.role === 'student'
  const [page, setPage] = useState(isStudent ? 'timetable' : 'dashboard'),
    [data, setData] = useState(null),
    [focus, setFocus] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [menu, setMenu] = useState(false),
    [modal, setModal] = useState(null),
    [notice, setNotice] = useState('')
  const timer = useRef()
  const groups = isStudent ? studentMenus : menus
  async function reload() {
    setError('')
    try {
      if (isStudent) setData(await api('student/timetable'))
      else {
        const keys = user.role === 'admin' ? [...allKeys, 'users'] : allKeys
        const values = await Promise.all(keys.map((key) => api(key)))
        setData(Object.fromEntries(keys.map((key, i) => [key, values[i]])))
      }
    } catch (err) {
      setError(err.message)
    }
  }
  useEffect(() => {
    reload()
    return () => clearTimeout(timer.current)
  }, [])
  function go(name, examId = '') {
    setFocus(examId)
    setPage(name)
    setMenu(false)
    setModal(null)
    window.scrollTo(0, 0)
  }
  function flash(message) {
    clearTimeout(timer.current)
    setNotice(message)
    timer.current = setTimeout(() => setNotice(''), 3500)
  }
  async function perform(path, body, method, success, next) {
    setBusy(true)
    try {
      const response = await api(path, body, method)
      setModal(null)
      await reload()
      flash(success)
      next?.(response)
    } finally {
      setBusy(false)
    }
  }
  async function signOut() {
    try {
      await api('auth/logout', {})
      logout()
    } catch (e) {
      setError(e.message)
    }
  }
  const close = () => !busy && setModal(null)
  const view = { user, data, go, focus, setModal, busy, perform, close, reload }
  const title = groups.flatMap((g) => g[1]).find((item) => item[0] === page)?.[1]
  return (
    <div className="workspace">
      {menu && <button aria-label="Close menu" className="scrim" onClick={() => setMenu(false)} />}
      <aside className={menu ? 'open' : ''}>
        <Brand />
        <nav>
          {groups.map(([group, items]) => (
            <div key={group}>
              <small>{group}</small>
              {items.map(
                ([key, name, Icon]) =>
                  (key !== 'users' || user.role === 'admin') && (
                    <button
                      key={key}
                      onClick={() => go(key)}
                      className={key === page ? 'active' : ''}
                    >
                      <Icon />
                      {name}
                    </button>
                  )
              )}
            </div>
          ))}
        </nav>
        <div className="asidebottom">
          <button onClick={() => setModal({ type: 'password' })}>
            <KeyRound />
            Change password
          </button>
          <button onClick={signOut}>
            <LogOut />
            Sign out
          </button>
        </div>
      </aside>
      <div className="content">
        <header className="topbar">
          <div className="actions">
            <button className="mobile icon" aria-label="Menu" onClick={() => setMenu(true)}>
              <Menu />
            </button>
            <b>{title}</b>
            {demo && <span className="demobadge">Local demo</span>}
          </div>
          <div className="actions">
            <button
              className="icon"
              onClick={reload}
              title="Refresh data"
              aria-label="Refresh data"
            >
              <RefreshCw />
            </button>
            <div className="user">
              <span className="avatar">
                {user.name
                  .split(' ')
                  .slice(0, 2)
                  .map((s) => s[0])
                  .join('')}
              </span>
              <div>
                <b>{user.name}</b>
                <small>{roleName[user.role]}</small>
              </div>
            </div>
          </div>
        </header>
        <main className="canvas">
          <ErrorBox error={error} />
          {!data && !error && <p>Loading records…</p>}
          {data &&
            (isStudent ? (
              <StudentHome data={data} />
            ) : page === 'dashboard' ? (
              <Dashboard {...view} />
            ) : page === 'exams' ? (
              <Exams {...view} />
            ) : page === 'planner' ? (
              <Planner {...view} key={focus} />
            ) : page === 'reports' ? (
              <Analytics {...view} />
            ) : page === 'audit' ? (
              <Activity {...view} />
            ) : (
              <Records {...view} kind={page} key={page} />
            ))}
        </main>
      </div>
      {modal?.type === 'password' && <Password close={close} logout={logout} />}
      {modal?.type === 'editor' && <Editor {...view} {...modal} />}
      {modal?.type === 'confirm' && <Confirm {...view} {...modal} />}
      {notice && (
        <div role="status" className="toast">
          <Check />
          {notice}
        </div>
      )}
    </div>
  )
}
function App() {
  const [session, setSession] = useState(null),
    [error, setError] = useState('')
  useEffect(() => {
    api('session')
      .then(setSession)
      .catch((e) => setError(e.message))
    const expire = () => setSession((old) => ({ ...old, user: null }))
    window.addEventListener('expired', expire)
    return () => window.removeEventListener('expired', expire)
  }, [])
  if (error)
    return (
      <main className="bound">
        <ErrorBox error={error} />
        <button onClick={() => location.reload()}>Reconnect</button>
      </main>
    )
  if (!session)
    return (
      <div className="loading">
        <Brand />
      </div>
    )
  const login = (user) => setSession({ ...session, user })
  return session.user ? (
    <Workspace {...session} logout={() => login(null)} />
  ) : (
    <Public demo={session.demo} login={login} />
  )
}
createRoot(document.getElementById('root')).render(<App />)
