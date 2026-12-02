import { NavLink } from 'react-router-dom'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'
import { StatCard } from '../../components/molecules/StatCard.jsx'
import { DashboardBarChart } from '../../components/organisms/DashboardBarChart.jsx'
import { StudentTable } from '../../components/organisms/StudentTable.jsx'
import { useAcademicRecords, useStudents } from '../../utils/academicQueries.js'

const weekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

function countBy(records, getLabel) {
  const counts = new Map()
  records.forEach((record) => {
    const label = getLabel(record)
    counts.set(label, (counts.get(label) || 0) + 1)
  })
  return [...counts].map(([label, value]) => ({ label, value }))
}

export function AdminDashboard() {
  const { data: students = [], error, isPending } = useStudents()
  const coursesQuery = useAcademicRecords('courses')
  const classesQuery = useAcademicRecords('classes')
  const date = new Date()
  const academicYear = date.getMonth() >= 6
    ? `${date.getFullYear()}/${String(date.getFullYear() + 1).slice(-2)}`
    : `${date.getFullYear() - 1}/${String(date.getFullYear()).slice(-2)}`
  const programCount = isPending ? '...' : new Set(students.map((student) => student.major)).size
  const studentsByProgram = countBy(students, (student) => student.major || 'Belum ditentukan')
    .sort((first, second) => second.value - first.value)
  const courses = coursesQuery.data || []
  const coursesBySemester = countBy(courses, (course) => course.semester
    ? `Semester ${course.semester}`
    : 'Belum ditentukan')
    .sort((first, second) => Number(first.label.replace(/\D/g, '')) - Number(second.label.replace(/\D/g, '')))
  const classes = classesQuery.data || []
  const classesByDay = countBy(classes, (classRecord) => classRecord.day || 'Belum dijadwalkan')
  const orderedClassesByDay = [
    ...weekdays.flatMap((day) => classesByDay.filter((entry) => entry.label === day)),
    ...classesByDay.filter((entry) => !weekdays.includes(entry.label)),
  ]

  return (
    <>
      <PageHeading eyebrow="RINGKASAN" title="Dashboard Admin" description="Pantau aktivitas dan kelola data akademik kampus." />
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="stats-grid" aria-label="Ringkasan data">
        <StatCard icon="♙" label="Total Mahasiswa" value={isPending ? '...' : students.length} note="Mahasiswa terdaftar" />
        <StatCard icon="▤" label="Program Studi" value={programCount} note="Prodi terwakili" />
        <StatCard icon="◷" label="Tahun Akademik" value={academicYear} note="Semester berjalan" />
      </section>
      <section aria-label="Grafik statistik akademik" className="dashboard-charts">
        <DashboardBarChart
          data={studentsByProgram}
          description="Sebaran mahasiswa aktif berdasarkan program studi."
          error={error}
          loading={isPending}
          title="Mahasiswa per Program Studi"
          variant="chart-fill-blue"
        />
        <DashboardBarChart
          data={coursesBySemester}
          description="Jumlah mata kuliah pada setiap semester."
          error={coursesQuery.error}
          loading={coursesQuery.isPending}
          title="Mata Kuliah per Semester"
          variant="chart-fill-teal"
        />
        <DashboardBarChart
          data={orderedClassesByDay}
          description="Jumlah kelas yang dijadwalkan pada setiap hari."
          error={classesQuery.error}
          loading={classesQuery.isPending}
          title="Kelas per Hari"
          variant="chart-fill-violet"
        />
      </section>
      <section className="panel recent-students-panel">
        <div className="panel-heading"><div><h2>Mahasiswa terbaru</h2><p>Data mahasiswa yang terdaftar pada portal.</p></div><NavLink className="text-link" to="/admin/mahasiswa">Kelola mahasiswa <span>→</span></NavLink></div>
        {!error && <StudentTable students={students.slice(0, 4)} loading={isPending} />}
      </section>
      <section className="welcome-banner"><div><p className="eyebrow">PORTAL AKADEMIK</p><h2>Selamat bekerja, administrator.</h2><p>Pastikan informasi akademik kampus selalu terkelola dengan baik.</p></div><span className="banner-graphic" aria-hidden="true">✳</span></section>
    </>
  )
}
