import PDFDocument from 'pdfkit'
import ExcelJS from 'exceljs'
import { seatLabel } from './allocation.js'
const format = (t, style) =>
  new Date(t).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', ...style })
function when(row) {
  const opts = { hour: '2-digit', minute: '2-digit' }
  const date = { day: '2-digit', month: 'short', year: 'numeric' }
  return (
    format(row.start, date) +
    '   ' +
    format(row.start, opts) +
    ' - ' +
    format(
      row.end,
      format(row.start, date) === format(row.end, date) ? opts : { ...date, ...opts }
    ) +
    ' IST'
  )
}

function document(res, title) {
  const pdf = new PDFDocument({ size: 'A4', margin: 38, info: { Title: title } })
  pdf.pipe(res)
  function header() {
    pdf.rect(0, 0, 600, 76).fill('#14274b')
    pdf.fillColor('white').font('Helvetica-Bold').fontSize(20).text('SeatWise', 38, 28)
    pdf.fontSize(12).text(title, 255, 33, { align: 'right', width: 300 })
    pdf.fillColor('#1a3050')
  }
  header()
  pdf.on('pageAdded', header)
  return pdf
}
function line(pdf, str, x, y, w, size = 10, bold = false) {
  pdf.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size)
  while (pdf.widthOfString(str) > w && size > 6) pdf.fontSize(--size)
  pdf.text(str, x, y, { width: w, lineBreak: false, ellipsis: true, height: 22 })
}

export function ticket(res, student, entries) {
  const pdf = document(
    res.attachment('Hall-ticket-' + student.roll + '.pdf'),
    'EXAMINATION HALL TICKET'
  )
  line(pdf, student.name, 38, 100, 520, 19, true)
  line(
    pdf,
    student.roll + '    /    ' + student.department + '    /    Semester ' + student.semester,
    38,
    130,
    520,
    12
  )
  let y = 174
  for (const e of entries) {
    if (y > 687) {
      pdf.addPage()
      y = 104
      line(pdf, student.roll, 38, 80, 500, 11, true)
    }
    pdf.roundedRect(38, y, 519, 92, 8).fill('#edf3fc').fillColor('#173562')
    line(pdf, e.code + '   ' + e.name, 52, y + 13, 397, 13, true)
    line(pdf, when(e), 52, y + 38, 397, 11)
    line(pdf, [e.building, e.floor, e.hall].join('  /  '), 52, y + 61, 400, 11)
    line(pdf, 'SEAT', 478, y + 20, 65, 9, true)
    line(pdf, e.seat, 478, y + 37, 68, 25, true)
    y += 104
  }
  if (y > 769) {
    pdf.addPage()
    y = 115
  }
  line(
    pdf,
    'Published assignments only. Carry your student ID and follow the examination office instructions.',
    38,
    y,
    518,
    9
  )
  pdf.end()
}

export async function seating(res, exam, plan, { students, halls, subject }, format) {
  const name = 'Seating-' + subject.code + '-' + exam.status
  const people = new Map(students.map((s) => [s._id, s]))
  const rooms = new Map(halls.map((h) => [h._id, h.name]))
  const rows = plan.seats.map((s) => {
    const student = people.get(s.studentId)
    return [
      rooms.get(s.hallId),
      seatLabel(s),
      student?.roll || '-',
      s.blocked ? 'Blocked' : student?.name || 'Vacant',
      student?.department || '-',
    ]
  })
  const headings = ['Hall', 'Seat', 'Roll number', 'Student', 'Department']
  if (format === 'pdf') {
    const pdf = document(
      res.attachment(name + '.pdf'),
      'SEATING CHART   /   ' + exam.status.toUpperCase()
    )
    const widths = [106, 42, 99, 174, 98]
    function row(values, y, bold = false) {
      let x = 40
      values.forEach((v, i) => {
        line(pdf, v, x + 4, y, widths[i] - 8, 10, bold)
        x += widths[i]
      })
    }
    rows.forEach((values, i) => {
      if (i % 25 === 0) {
        if (i) pdf.addPage()
        line(pdf, subject.code + '   ' + subject.name, 38, 95, 518, 15, true)
        line(pdf, when(exam), 38, 120, 510, 11)
        row(headings, 155, true)
      }
      const y = 178 + (i % 25) * 24
      if ((i % 25) % 2 === 0)
        pdf
          .rect(38, y - 6, 519, 23)
          .fill('#edf3fc')
          .fillColor('#183456')
      row(values, y)
    })
    pdf.end()
    return
  }
  const book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('Seats', { views: [{ state: 'frozen', ySplit: 1 }] })
  sheet.addRow([...headings, 'Subject', 'Exam time', 'Plan status'])
  sheet.addRows(rows.map((r) => [...r, subject.code + ' ' + subject.name, when(exam), exam.status]))
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF153665' } }
  sheet.columns.forEach((c, i) => {
    c.width = [24, 10, 26, 33, 24, 40, 46, 14][i]
  })
  res.attachment(name + '.' + format)
  if (format === 'csv') await book.csv.write(res)
  else await book.xlsx.write(res)
  res.end()
}

export async function timetableCsv(res, entries) {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Timetable')
  sheet.addRow(['Subject code', 'Subject', 'Exam time', 'Building', 'Floor', 'Hall', 'Seat'])
  for (const e of entries)
    sheet.addRow([
      e.code,
      e.name,
      when(e),
      e.building || '',
      e.floor || '',
      e.hall || '',
      e.seat || 'Pending',
    ])
  res.attachment('My-timetable.csv')
  await workbook.csv.write(res)
  res.end()
}
