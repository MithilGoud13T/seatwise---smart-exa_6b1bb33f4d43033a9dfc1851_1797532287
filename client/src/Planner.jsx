import { usableSeats } from './common.jsx'
import React, { useEffect, useState } from 'react'
import {
  Grid2X2,
  LockKeyhole,
  ArrowLeftRight,
  Check,
  CalendarDays,
  Users,
  Building2,
  Plus,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react'
import {
  api,
  byId,
  unique,
  matches,
  when,
  period,
  SearchBox,
  ErrorBox,
  Badge,
  DownloadLinks,
  Empty,
  label,
} from './common'
import { edit } from './Records'

export default function Planner({ data, focus, go, setModal, busy, perform, reload }) {
  const [id, setId] = useState(
    focus || data.exams.find((e) => e.status === 'Draft')?._id || data.exams[0]?._id
  )
  const exam = byId(data.exams, id) || data.exams[0]
  const [plan, setPlan] = useState(null),
    [error, setError] = useState(''),
    [room, setRoom] = useState(''),
    [q, setQ] = useState(''),
    [dept, setDept] = useState(''),
    [pick, setPick] = useState([])
  const [matchIdx, setMatch] = useState(0)
  useEffect(() => {
    if (q || dept)
      document
        .querySelector('.seat.target')
        ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [q, dept, matchIdx, room, plan])
  const path = 'exams/' + exam?._id + '/'
  const locked = exam?.status === 'Published'
  useEffect(() => {
    let ignore = false
    setError('')
    setPlan(null)
    setPick([])
    if (exam && exam.status !== 'Scheduled') {
      api(path + 'plan')
        .then((p) => {
          if (!ignore) setPlan(p)
        })
        .catch((e) => {
          if (!ignore) setError(e.message)
        })
    }
    return () => {
      ignore = true
    }
  }, [exam])
  useEffect(() => {
    setRoom('')
    setQ('')
    setDept('')
    setMatch(0)
  }, [exam?._id])
  if (!exam)
    return (
      <section className="card">
        <Empty>
          Create an examination to plan seats.
          <br />
          <br />
          <button className="primary" onClick={() => edit(setModal, 'exams')}>
            <Plus />
            New exam
          </button>
        </Empty>
      </section>
    )
  const title = (e) => byId(data.subjects, e.subjectId)?.name
  const halls = exam.hallIds.map((k) => byId(data.halls, k))
  const total = halls.reduce((n, h) => n + usableSeats(h), 0)
  const hall = byId(halls, room) || halls[0],
    floor = byId(data.floors, hall.floorId)
  const students = new Map(data.students.map((s) => [s._id, s]))
  const departments = unique(exam.studentIds.map((k) => students.get(k)?.department))
  const seats = (plan?.seats || []).map((s, index) => ({
    ...s,
    index,
    student: students.get(s.studentId),
  }))
  const filtered = (query, branch) =>
    seats.filter(
      (s) =>
        s.student &&
        (!branch || s.student.department === branch) &&
        matches(s.student.roll + ' ' + s.student.name, query)
    )
  const hits = filtered(q, dept)
  const filter = !!(q || dept)
  const found = new Set(hits.map((s) => s.index))
  function search(query, branch, at = 0) {
    const list = filtered(query, branch)
    setMatch(at)
    setQ(query)
    setDept(branch)
    if (list[at]) setRoom(list[at].hallId)
  }
  const describe = (i) => {
    const s = seats[i]
    return s
      ? byId(halls, s.hallId).name + ' / ' + label(s) + ' · ' + (s.student?.roll || 'Vacant')
      : ''
  }
  function select(i) {
    setError('')
    setPick((old) =>
      old.includes(i) ? old.filter((v) => v !== i) : old.length < 2 ? [...old, i] : [i]
    )
  }
  function confirm(action) {
    const details = {
      publish: [
        'Publish and lock?',
        'Publish plan',
        'All ' +
          exam.studentIds.length +
          ' assignments will become visible to students and through public roll lookup. This action cannot be undone.',
        'Plan published and locked',
      ],
      discard: [
        'Discard draft?',
        'Discard draft',
        'All current seat assignments and swaps will be removed. The exam, roster and hall reservations will remain.',
        'Draft discarded',
      ],
      swap: [
        'Confirm seat swap?',
        'Confirm swap',
        describe(pick[0]) +
          ' ↔ ' +
          describe(pick[1]) +
          '. The server will check department separation before saving.',
        'Seats swapped',
      ],
    }
    const [title, button, detail, success] = details[action]
    setModal({
      type: 'confirm',
      title,
      button,
      detail,
      success,
      danger: action === 'discard',
      path: path + action,
      method: 'POST',
      body: {
        revision: exam.revision,
        ...(action === 'swap' ? { first: pick[0], second: pick[1] } : {}),
      },
      next: () => {
        setPick([])
        setQ('')
        setDept('')
      },
    })
  }
  async function generate() {
    setError('')
    try {
      await perform(path + 'allocate', { revision: exam.revision }, 'POST', 'Draft generated')
    } catch (e) {
      setError(e.message)
    }
  }
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Seat planner</h1>
          <p>Review seating by hall and check department separation.</p>
        </div>
        <div className="actions">
          {exam.status === 'Draft' && plan && (
            <>
              <button className="danger" disabled={busy} onClick={() => confirm('discard')}>
                Discard draft
              </button>
              <button
                disabled={busy || !!pick.length}
                className="primary"
                onClick={() => confirm('publish')}
              >
                <LockKeyhole />
                Publish plan
              </button>
            </>
          )}
          {locked && (
            <span className="locked">
              <LockKeyhole />
              Published & locked
            </span>
          )}
        </div>
      </div>
      <section className="card examselect">
        <div className="row">
          <select aria-label="Choose exam" value={exam._id} onChange={(e) => setId(e.target.value)}>
            {data.exams.map((e) => (
              <option key={e._id} value={e._id}>
                {title(e)} · {when(e.start)} · {e.status}
              </option>
            ))}
          </select>
          {plan && <DownloadLinks exam={exam} />}
        </div>
        <div className="meta">
          <span>
            <CalendarDays />
            {when(exam.start)} · {period(exam)} IST
          </span>
          <span>
            <Users />
            {exam.studentIds.length} students
          </span>
          <span>
            <Building2 />
            {halls.length} halls · {total} seats
          </span>
          <Badge>{exam.status}</Badge>
        </div>
      </section>
      <ErrorBox error={error} />
      {exam.status === 'Scheduled' ? (
        <section className="card generate">
          <span className="tile">
            <Grid2X2 />
          </span>
          <h2>Ready to allocate seats</h2>
          <p>
            {halls.map((h) => h.name).join(', ')} · {departments.join(', ')}
          </p>
          <p>
            The planner keeps students from the same department apart horizontally and vertically.
            Diagonal seats are allowed.
          </p>
          <div className="actions">
            <button onClick={() => edit(setModal, 'exams', exam)}>Edit exam</button>
            <button className="primary" disabled={busy} onClick={generate}>
              <Grid2X2 />
              Generate plan
            </button>
          </div>
        </section>
      ) : (
        plan && (
          <>
            <div className="tabs">
              {halls.map((h) => (
                <button
                  key={h._id}
                  className={hall === h ? 'selected' : ''}
                  onClick={() => setRoom(h._id)}
                >
                  {h.name}
                  <small>
                    {seats.filter((s) => s.hallId === h._id && s.studentId).length}/{usableSeats(h)}
                  </small>
                </button>
              ))}
            </div>
            <section className="card planner">
              <div className="toolbar">
                <div>
                  <h2>Hall {hall.name}</h2>
                  <small>
                    {byId(data.buildings, floor.buildingId)?.name} · {floor.name} · {hall.rows} rows
                    × {hall.cols} columns{' '}
                    {hall.blocked?.length > 0 && ' · ' + hall.blocked.length + ' blocked'}
                  </small>
                </div>
                <div className="filters">
                  <SearchBox
                    value={q}
                    set={(v) => search(v, dept)}
                    placeholder="Search roll or name"
                  />
                  <select
                    value={dept}
                    aria-label="Filter department"
                    onChange={(e) => search(q, e.target.value)}
                  >
                    <option value="">All departments</option>
                    {departments.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>
              {filter && (
                <div className="matchbar">
                  {hits.length
                    ? matchIdx +
                      1 +
                      ' of ' +
                      hits.length +
                      ' matches · ' +
                      describe(hits[matchIdx]?.index)
                    : 'No matches'}
                  <button
                    className="icon"
                    disabled={matchIdx === 0}
                    aria-label="Previous match"
                    onClick={() => search(q, dept, matchIdx - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    className="icon"
                    disabled={matchIdx >= hits.length - 1}
                    aria-label="Next match"
                    onClick={() => search(q, dept, matchIdx + 1)}
                  >
                    <ChevronRight />
                  </button>
                  <button className="link" onClick={() => search('', '')}>
                    Clear filter
                  </button>
                </div>
              )}
              <div className="legend">
                {departments.map((d, i) => (
                  <span className={'c' + (i % 6)} key={d}>
                    <i />
                    {d}
                  </span>
                ))}
                <span className="vacant">
                  <i />
                  Vacant
                </span>
              </div>
              {!locked && (
                <div className="swapbar">
                  <div>
                    <ArrowLeftRight />
                    {pick.length
                      ? pick.map(describe).join(' ↔ ') +
                        (pick.length === 1 ? ' · Select a second seat' : '')
                      : 'Select two seats to swap students or move a student to a vacancy.'}
                  </div>
                  {pick.length > 0 && (
                    <div className="actions">
                      <button className="link" onClick={() => setPick([])}>
                        Clear
                      </button>
                      <button
                        className="primary small"
                        disabled={busy || pick.length !== 2}
                        onClick={() => confirm('swap')}
                      >
                        Swap seats
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="room">
                <div className="front">Front of hall</div>
                <div
                  className="seatgrid"
                  style={{ gridTemplateColumns: 'repeat(' + hall.cols + ', minmax(100px, 1fr))' }}
                >
                  {seats
                    .filter((s) => s.hallId === hall._id)
                    .map((s) => {
                      const person = s.student,
                        active = pick.includes(s.index)
                      return (
                        <button
                          key={s.index}
                          aria-pressed={active}
                          title={s.blocked ? 'Blocked' : person?.name || 'Vacant'}
                          disabled={locked || s.blocked}
                          onClick={() => select(s.index)}
                          className={
                            'seat ' +
                            (person
                              ? 'c' + (departments.indexOf(person.department) % 6)
                              : s.blocked
                                ? 'blocked'
                                : 'vacant') +
                            (active ? ' picked' : '') +
                            (filter && !found.has(s.index) && !active ? ' faded' : '') +
                            (filter && hits[matchIdx]?.index === s.index ? ' target' : '')
                          }
                        >
                          <span>
                            <b>{label(s)}</b>
                            {active ? <Check /> : person?.department}
                          </span>
                          <strong>{s.blocked ? 'Blocked' : person?.roll || 'Vacant'}</strong>
                        </button>
                      )
                    })}
                </div>
              </div>
            </section>
          </>
        )
      )}
    </>
  )
}
