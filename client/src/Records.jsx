import { usableSeats } from './common.jsx'
import React, { useState } from 'react'
import { Pencil, Trash2, Plus, ChevronRight, ChevronLeft, Check } from 'lucide-react'
import {
  byId,
  Dialog,
  SearchBox,
  ErrorBox,
  Empty,
  unique,
  matches,
  local,
  iso,
  roleName,
} from './common'

const names = {
  students: 'student',
  subjects: 'subject',
  buildings: 'building',
  floors: 'floor',
  halls: 'hall',
  users: 'account',
  exams: 'exam',
}
const titles = {
  students: 'Students',
  subjects: 'Subjects',
  buildings: 'Buildings',
  floors: 'Floors',
  halls: 'Halls',
  users: 'Accounts',
}
const header = {
  students: ['Roll number', 'Name', 'Department', 'Semester'],
  subjects: ['Subject code', 'Name'],
  buildings: ['Building', 'Floors'],
  floors: ['Floor', 'Building', 'Halls'],
  halls: ['Hall', 'Building', 'Floor', 'Rows × columns', 'Blocked', 'Usable seats'],
  users: ['Name', 'Email', 'Role', 'Student roll'],
}
function columns(data, kind, r) {
  const building = (f) => byId(data.buildings, f?.buildingId)?.name
  const floor = byId(data.floors, r.floorId)
  switch (kind) {
    case 'students':
      return [r.roll, r.name, r.department, r.semester]
    case 'subjects':
      return [r.code, r.name]
    case 'buildings':
      return [r.name, data.floors.filter((f) => f.buildingId === r._id).length]
    case 'floors':
      return [r.name, building(r), data.halls.filter((h) => h.floorId === r._id).length]
    case 'halls':
      return [
        r.name,
        building(floor),
        floor?.name,
        r.rows + ' × ' + r.cols,
        r.blocked?.join(', ') || '—',
        usableSeats(r),
      ]
    case 'users':
      return [r.name, r.email, roleName[r.role], byId(data.students, r.studentId)?.roll || '—']
  }
}
export function edit(setModal, kind, record) {
  setModal({ type: 'editor', kind, record })
}
export function remove(setModal, kind, record, label) {
  const account = kind === 'users'
  setModal({
    type: 'confirm',
    title: (account ? 'Revoke access' : 'Delete ' + names[kind]) + '?',
    detail: account
      ? 'Revoke sign-in access for ' + record.email + '? The student record will be kept.'
      : 'Remove ' + label + '? Records still in use will be protected.',
    button: account ? 'Revoke access' : 'Delete',
    danger: true,
    path: kind + '/' + record._id,
    method: 'DELETE',
    body: kind === 'exams' ? { revision: record.revision } : {},
    success: account ? 'Account revoked' : 'Record deleted',
  })
}
export function Confirm({
  title,
  detail,
  button,
  danger,
  path,
  body,
  method,
  success,
  perform,
  close,
  busy,
  next,
}) {
  const [error, set] = useState('')
  return (
    <Dialog title={title} close={close}>
      <div className="stack">
        <p>{detail}</p>
        <ErrorBox error={error} />
        <div className="actions end">
          <button onClick={close}>Cancel</button>
          <button
            className={danger ? 'destructive' : 'primary'}
            disabled={busy}
            onClick={() => perform(path, body, method, success, next).catch((e) => set(e.message))}
          >
            {busy ? 'Saving…' : button}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
export function Records({ data, kind, setModal }) {
  const [tab, setTab] = useState(kind),
    [q, search] = useState(''),
    [page, jump] = useState(0)
  const campus = kind === 'halls'
  const rows = data[tab]
    .map((r) => [r, columns(data, tab, r)])
    .filter(([, cells]) => matches(cells.join(' '), q))
  const pages = Math.max(1, Math.ceil(rows.length / 12)),
    current = Math.min(page, pages - 1)
  function set(v) {
    search(v)
    jump(0)
  }
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>{campus ? 'Campus & halls' : titles[tab]}</h1>
          <p>
            {
              {
                students: 'Manage student roll numbers, departments and semesters.',
                subjects: 'Maintain subject names and exam codes.',
                halls: 'Add a building, then a floor, then its examination halls.',
                users: 'Register officers or link a student account to a roll number.',
              }[kind]
            }
          </p>
        </div>
        <button className="primary" onClick={() => edit(setModal, tab)}>
          <Plus />
          Add {names[tab]}
        </button>
      </div>
      {campus && (
        <div className="tabs">
          {['buildings', 'floors', 'halls'].map((key) => (
            <button
              key={key}
              className={tab === key ? 'selected' : ''}
              onClick={() => {
                setTab(key)
                set('')
              }}
            >
              {titles[key]} <small>{data[key].length}</small>
            </button>
          ))}
        </div>
      )}
      <section className="card">
        <div className="toolbar">
          <SearchBox value={q} set={set} placeholder={'Search ' + titles[tab].toLowerCase()} />
          <small>{rows.length} records</small>
        </div>
        {rows.length ? (
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  {header[tab].map((name) => (
                    <th key={name}>{name}</th>
                  ))}
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.slice(current * 12, current * 12 + 12).map(([r, cells]) => (
                  <tr key={r._id}>
                    {cells.map((v, i) => (
                      <td key={i}>{i === 0 ? <b>{v}</b> : v}</td>
                    ))}
                    <td>
                      <div className="actions end">
                        {tab !== 'users' && (
                          <button
                            className="icon"
                            title={'Edit ' + r.name}
                            onClick={() => edit(setModal, tab, r)}
                          >
                            <Pencil />
                          </button>
                        )}
                        {r.role !== 'admin' && (
                          <button
                            className="icon danger"
                            title={'Remove ' + r.name}
                            onClick={() => remove(setModal, tab, r, r.name)}
                          >
                            <Trash2 />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No matching {titles[tab].toLowerCase()}.</Empty>
        )}
        {pages > 1 && (
          <div className="pagination">
            <button
              aria-label="Previous"
              className="icon"
              disabled={!current}
              onClick={() => jump(current - 1)}
            >
              <ChevronLeft />
            </button>
            Page {current + 1} of {pages}
            <button
              aria-label="Next"
              className="icon"
              disabled={current === pages - 1}
              onClick={() => jump(current + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        )}
      </section>
    </>
  )
}
const fields = {
  students: [
    ['name', 'Full name'],
    ['roll', 'Roll number'],
    ['department', 'Department code'],
    ['semester', 'Semester', 'number'],
  ],
  subjects: [
    ['code', 'Subject code'],
    ['name', 'Subject name'],
  ],
  buildings: [['name', 'Building name']],
  floors: [
    ['buildingId', 'Building', 'buildings'],
    ['name', 'Floor name'],
  ],
  halls: [
    ['floorId', 'Building and floor', 'floors'],
    ['name', 'Hall name or number'],
    ['rows', 'Rows', 'number'],
    ['cols', 'Columns', 'number'],
    ['blocked', 'Blocked seats (optional)'],
  ],
  users: [
    ['role', 'Account role', 'roles'],
    ['name', 'Full name'],
    ['studentId', 'Student', 'students'],
    ['email', 'Email', 'email'],
    ['password', 'Initial password', 'password'],
  ],
  exams: [
    ['subjectId', 'Subject', 'subjects'],
    ['start', 'Starts (IST)', 'datetime-local'],
    ['end', 'Ends (IST)', 'datetime-local'],
  ],
}
function choices(type, data) {
  switch (type) {
    case 'roles':
      return [
        ['officer', 'Officer'],
        ['student', 'Student'],
      ]
    case 'buildings':
      return data.buildings.map((b) => [b._id, b.name])
    case 'floors':
      return data.floors.map((f) => [
        f._id,
        byId(data.buildings, f.buildingId).name + ' · ' + f.name,
      ])
    case 'subjects':
      return data.subjects.map((s) => [s._id, s.code + ' · ' + s.name])
    case 'students':
      return data.students
        .filter((s) => !data.users?.some((u) => u.studentId === s._id))
        .map((s) => [s._id, s.roll + ' · ' + s.name])
    default:
      return null
  }
}
const toggle = (list, key) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key])
function Roster({ data, halls, students, setHalls, setStudents }) {
  const [dept, department] = useState(''),
    [q, set] = useState(''),
    [sem, semester] = useState('')
  const available = data.students.filter(
    (s) =>
      (!dept || s.department === dept) &&
      (!sem || s.semester === Number(sem)) &&
      matches(s.roll + ' ' + s.name, q)
  )
  const keys = available.map((s) => s._id)
  const count = data.halls.reduce((n, h) => n + (halls.includes(h._id) ? usableSeats(h) : 0), 0)
  return (
    <>
      <div>
        <div className="row">
          <b>Examination halls</b>
          <small>{count} seats</small>
        </div>
        <div className="choices">
          {data.halls.map((h) => (
            <button
              key={h._id}
              type="button"
              aria-pressed={halls.includes(h._id)}
              className={halls.includes(h._id) ? 'chosen' : ''}
              onClick={() => setHalls(toggle(halls, h._id))}
            >
              {h.name} · {usableSeats(h)}
            </button>
          ))}
          {!data.halls.length && 'Add a hall first.'}
        </div>
      </div>
      <div>
        <div className="row">
          <b>Candidates · {students.length} selected</b>
          <button type="button" className="link" onClick={() => setStudents([])}>
            Clear all
          </button>
        </div>
        <div className="filters">
          <SearchBox value={q} set={set} placeholder="Name or roll" />
          <select aria-label="Department" value={dept} onChange={(e) => department(e.target.value)}>
            <option value="">All departments</option>
            {unique(data.students.map((s) => s.department)).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <select aria-label="Semester" value={sem} onChange={(e) => semester(e.target.value)}>
            <option value="">All semesters</option>
            {unique(data.students.map((s) => s.semester)).map((x) => (
              <option key={x} value={x}>
                Sem {x}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <button
            type="button"
            className="link"
            onClick={() => setStudents([...new Set([...students, ...keys])])}
          >
            Select all {keys.length} matching
          </button>
          <button
            type="button"
            className="link"
            onClick={() => setStudents(students.filter((k) => !keys.includes(k)))}
          >
            Deselect matching
          </button>
        </div>
        <div className="roster">
          {available.map((s) => (
            <label key={s._id}>
              <input
                type="checkbox"
                checked={students.includes(s._id)}
                onChange={() => setStudents(toggle(students, s._id))}
              />
              {s.roll} · {s.name}
            </label>
          ))}
          {!available.length && 'No matching students.'}
        </div>
      </div>
    </>
  )
}
export function Editor({ kind, record, data, perform, close, busy, go }) {
  const [error, setError] = useState(''),
    [role, setRole] = useState('officer')
  const [halls, setHalls] = useState(record?.hallIds || []),
    [students, setStudents] = useState(record?.studentIds || [])
  const exam = kind === 'exams'
  const title = (record ? 'Edit ' : exam ? 'New ' : 'Add ') + names[kind]
  async function submit(e) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.target))
    if (kind === 'halls') values.blocked = values.blocked.split(/[,\s]+/).filter(Boolean)
    for (const [key, , type] of fields[kind]) {
      if (type === 'number') values[key] = Number(values[key])
      if (type === 'datetime-local') values[key] = iso(values[key])
    }
    if (exam) {
      if (!students.length || !halls.length)
        return setError('Choose at least one hall and one candidate.')
      Object.assign(values, { hallIds: halls, studentIds: students })
      if (record) values.revision = record.revision
    }
    if (kind === 'users' && role === 'student')
      values.name = byId(data.students, values.studentId).name
    const path = kind === 'users' ? 'auth/register' : kind + (record ? '/' + record._id : '')
    try {
      await perform(
        path,
        values,
        record ? 'PUT' : 'POST',
        exam ? 'Exam saved' : 'Record saved',
        exam ? (r) => go('planner', r._id) : undefined
      )
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <Dialog title={title} close={close} wide={exam}>
      <form className="stack" onSubmit={submit}>
        <div className={exam ? 'examfields' : 'stack'}>
          {fields[kind].map(([key, title, type = 'text']) => {
            if (
              kind === 'users' &&
              ((key === 'name' && role === 'student') ||
                (key === 'studentId' && role === 'officer'))
            )
              return null
            const list = choices(type, data)
            const value = key === 'blocked' ? record?.blocked?.join(', ') : record?.[key]
            return (
              <label key={key}>
                {title}
                {list ? (
                  <select
                    required
                    name={key}
                    defaultValue={value ?? (key === 'role' ? role : '')}
                    onChange={key === 'role' ? (e) => setRole(e.target.value) : undefined}
                  >
                    <option value="" disabled>
                      {list.length ? 'Choose…' : 'No available records'}
                    </option>
                    {list.map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required={key !== 'blocked'}
                    name={key}
                    min={type === 'number' ? 1 : undefined}
                    max={type === 'number' ? (key === 'semester' ? 12 : 26) : undefined}
                    type={type}
                    minLength={type === 'password' ? 10 : undefined}
                    placeholder={
                      key === 'blocked'
                        ? 'A1, B3'
                        : type === 'password'
                          ? 'At least 10 characters'
                          : ''
                    }
                    defaultValue={type === 'datetime-local' && value ? local(value) : value}
                  />
                )}
              </label>
            )
          })}
        </div>
        {exam && <Roster {...{ data, halls, students, setHalls, setStudents }} />}
        <ErrorBox error={error} />
        <div className="actions end">
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            <Check />
            {busy ? 'Saving…' : exam ? 'Save exam' : 'Save ' + names[kind]}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
