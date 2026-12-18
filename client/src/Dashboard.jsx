import { usableSeats } from './common.jsx'
import React, { useState } from 'react'
import {
  Users,
  Building2,
  CalendarDays,
  ArrowRight,
  Plus,
  Grid2X2,
  ChevronRight,
  History,
  Pencil,
  Trash2,
  LockKeyhole,
  ClipboardCheck,
  AlertTriangle,
  FileBarChart2,
} from 'lucide-react'
import {
  byId,
  matches,
  when,
  period,
  Badge,
  Empty,
  SearchBox,
  DownloadLinks,
  clock,
} from './common'
import { edit, remove } from './Records'

export function Dashboard(view) {
  const { user, data, go, setModal } = view
  const drafts = data.exams.filter((e) => e.status === 'Draft')
  const total = data.halls.reduce((sum, h) => sum + usableSeats(h), 0)
  const latest = data.exams.filter((e) => new Date(e.end) > new Date()).slice(0, 5)
  const published = data.exams.filter((e) => e.status === 'Published').length
  const unallocated = data.exams.filter((e) => e.status === 'Scheduled').length
  const upcoming = data.exams.filter((e) => new Date(e.start) > new Date()).length
  const planned = data.exams.filter((e) => e.status === 'Draft').length
  const metrics = [
    [CalendarDays, 'Examinations', data.exams.length, 'exams', 'All sessions'],
    [
      Users,
      'Students',
      data.students.length,
      'students',
      data.reports.departments.length + ' departments',
    ],
    [Building2, 'Exam halls', data.halls.length, 'halls', total + ' seats'],
    [Grid2X2, 'Draft plans', drafts.length, 'planner', 'Awaiting review'],
  ]
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Welcome, {user.name.split(' ')[0]}</h1>
          <p>
            {when(new Date(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}{' '}
            · Campus overview
          </p>
        </div>
        <button className="primary" onClick={() => edit(setModal, 'exams')}>
          <Plus />
          New exam
        </button>
      </div>
      <section className="ops-banner" aria-label="Examination operations overview">
        <div>
          <div className="ops-kicker">Academic administration / Examination cell</div>
          <h2>Examination Control Centre</h2>
          <p>Coordinate examination sessions, validate room capacity, review seating plans and release verified allocations to students.</p>
        </div>
        <span className="ops-status"><i /> Operations console active</span>
      </section>
      <div className="ops-summary">
        <div><small>Published sessions</small><strong>{published}</strong><span>Released to students</span></div>
        <div className={unallocated ? 'ops-alert' : ''}><small>Awaiting allocation</small><strong>{unallocated}</strong><span>Requires seating generation</span></div>
        <div><small>Pending approval</small><strong>{planned}</strong><span>Draft plans to review</span></div>
        <div><small>Upcoming sessions</small><strong>{upcoming}</strong><span>Scheduled in the future</span></div>
      </div>
      <div className="ops-actions">
        <button onClick={() => go('exams')}><CalendarDays /> Examination register <ArrowRight /></button>
        <button onClick={() => go('planner')}><ClipboardCheck /> Allocation workspace <ArrowRight /></button>
        <button onClick={() => go('reports')}><FileBarChart2 /> Operational reports <ArrowRight /></button>
        <button onClick={() => go('audit')}><History /> Activity trail <ArrowRight /></button>
      </div>
      <div className="metrics">
        {metrics.map(([Icon, name, count, page, caption], i) => (
          <button key={name} className={'card metric c' + i} onClick={() => go(page)}>
            <span>
              <b>{name}</b>
              <span className="tile">
                <Icon />
              </span>
            </span>
            <strong>{count}</strong>
            <small>{caption}</small>
          </button>
        ))}
      </div>
      <div className="panels">
        <section className="card">
          <div className="panelhead">
            <h2>Upcoming examinations</h2>
            <button className="link" onClick={() => go('exams')}>
              View all <ArrowRight />
            </button>
          </div>
          <ExamTable {...view} exams={latest} compact />
        </section>
        <section className="card distribution">
          <div className="panelhead">
            <h2>Students by department</h2>
          </div>
          <Distribution data={data} />
        </section>
      </div>
      <section className="card">
        <div className="panelhead">
          <h2>Recent activity</h2>
          <button className="link" onClick={() => go('audit')}>
            Audit log <ArrowRight />
          </button>
        </div>
        <Log rows={data.audit.slice(0, 4)} />
      </section>
    </>
  )
}
function Distribution({ data }) {
  const list = data.reports.departments
  if (!list.length) return <Empty>Add students to see the breakdown.</Empty>
  return (
    <div className="bars">
      {list.map(({ _id, count }, i) => (
        <div key={_id} className={'c' + (i % 6)}>
          <div className="row">
            <b>{_id}</b>
            <span>
              {count} <small>· {Math.round((count / data.students.length) * 100)}%</small>
            </span>
          </div>
          <div className="track">
            <div style={{ width: (count / data.students.length) * 100 + '%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}
function ExamTable({ exams, data, go, setModal, compact }) {
  if (!exams.length) return <Empty>No exams to show.</Empty>
  return (
    <div className="tablewrap">
      <table>
        <thead>
          <tr>
            <th>Subject</th>
            <th>Date & time (IST)</th>
            {!compact && (
              <>
                <th>Students</th>
                <th>Halls</th>
              </>
            )}
            <th>Seating</th>
            <th>
              <span className="sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {exams.map((e) => {
            const sub = byId(data.subjects, e.subjectId)
            return (
              <tr key={e._id}>
                <td>
                  <b>{sub.name}</b>
                  <small>{sub.code}</small>
                </td>
                <td>
                  {when(e.start)}
                  <small>{period(e)}</small>
                </td>
                {!compact && (
                  <>
                    <td>{e.studentIds.length}</td>
                    <td>{e.hallIds.map((id) => byId(data.halls, id).name).join(', ')}</td>
                  </>
                )}
                <td>
                  <Badge>{e.status}</Badge>
                </td>
                <td>
                  <div className="actions end">
                    {!compact && e.status === 'Scheduled' && (
                      <>
                        <button
                          className="icon"
                          title="Edit exam"
                          onClick={() => edit(setModal, 'exams', e)}
                        >
                          <Pencil />
                        </button>
                        <button
                          className="icon danger"
                          title="Delete exam"
                          onClick={() => remove(setModal, 'exams', e, sub.name)}
                        >
                          <Trash2 />
                        </button>
                      </>
                    )}
                    <button
                      className={compact ? 'icon' : 'small'}
                      aria-label={'Open ' + sub.name}
                      onClick={() => go('planner', e._id)}
                    >
                      {!compact &&
                        (e.status === 'Scheduled'
                          ? 'Plan seats'
                          : e.status === 'Draft'
                            ? 'Review'
                            : 'View')}
                      <ChevronRight />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
export function Exams(view) {
  const { data, setModal } = view
  const [q, set] = useState(''),
    [filter, setFilter] = useState('')
  const exams = data.exams.filter((e) => {
    const s = byId(data.subjects, e.subjectId)
    return (
      (!filter || e.status === filter) && matches(s.name + ' ' + s.code + ' ' + when(e.start), q)
    )
  })
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Examinations</h1>
          <p>Schedule sessions, assign halls and review seating.</p>
        </div>
        <button className="primary" onClick={() => edit(setModal, 'exams')}>
          <Plus />
          New exam
        </button>
      </div>
      <section className="card">
        <div className="toolbar">
          <SearchBox value={q} set={set} placeholder="Search by subject or date" />
          <select
            value={filter}
            aria-label="Plan status"
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {['Scheduled', 'Draft', 'Published'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <ExamTable {...view} exams={exams} />
      </section>
    </>
  )
}
function Log({ rows }) {
  return rows.length ? (
    <div className="logs">
      {rows.map((a) => (
        <div className="log" key={a._id}>
          <span className="tile">
            {a.action.startsWith('Published') ? <LockKeyhole /> : <History />}
          </span>
          <div>
            <b>{a.action}</b> · {a.detail}
            <small>{a.actor}</small>
          </div>
          <small>
            {when(a.createdAt)} · {clock(a.createdAt)}
          </small>
        </div>
      ))}
    </div>
  ) : (
    <Empty>No matching activity.</Empty>
  )
}
export function Activity({ data }) {
  const [q, set] = useState('')
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Audit log</h1>
          <p>Latest 200 record and allocation changes · IST</p>
        </div>
        <SearchBox value={q} set={set} placeholder="Search actions or staff" />
      </div>
      <section className="card">
        <Log
          rows={data.audit.filter((a) => matches(a.actor + ' ' + a.action + ' ' + a.detail, q))}
        />
      </section>
    </>
  )
}
export function Analytics({ data }) {
  const plans = data.reports.plans
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Reports</h1>
          <p>Seat usage for generated plans and department enrolment.</p>
        </div>
      </div>
      <div className="panels">
        <section className="card">
          <div className="panelhead">
            <h2>Seating charts</h2>
          </div>
          {plans.length === 0 && <Empty>Generate a plan to enable downloads.</Empty>}
          {data.exams.map((e) => {
            const p = byId(plans, e._id)
            if (!p) return null
            return (
              <div className="report" key={e._id}>
                <div className="row">
                  <h3>{byId(data.subjects, e.subjectId).name}</h3>
                  <Badge>{e.status}</Badge>
                </div>
                <p>
                  {when(e.start)} · {p.occupied} of {p.total} seats used ·{' '}
                  {Math.round((p.occupied / p.total) * 100)}%
                </p>
                <div className="track">
                  <div style={{ width: (p.occupied / p.total) * 100 + '%' }} />
                </div>
                <DownloadLinks exam={e} />
              </div>
            )
          })}
        </section>
        <section className="card">
          <div className="panelhead">
            <h2>Students by department</h2>
          </div>
          <Distribution data={data} />
        </section>
      </div>
    </>
  )
}
