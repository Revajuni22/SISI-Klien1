import { useMemo, useState } from 'react'
import { ActionButton } from '../../components/atoms/ActionButton.jsx'
import { StatusBadge } from '../../components/atoms/StatusBadge.jsx'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'
import { Pagination } from '../../components/molecules/Pagination.jsx'
import {
  useAcademicRecords,
  useCreateAcademicRecord,
  useDeleteAcademicRecord,
  useUpdateAcademicRecord,
} from '../../utils/academicQueries.js'
import { MAX_LECTURER_SKS, MAX_STUDENT_SKS } from '../../../shared/academicLimits.js'
import { confirmAction } from '../../utils/swalHelper.js'

const pageSize = 10
const emptyRecords = []
const weekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

function getStudentLoad(studentId, classRecords, courses, excludedClassId) {
  const takenCourses = new Set()
  let sks = 0

  for (const classRecord of classRecords) {
    if (classRecord.id === excludedClassId
      || !classRecord.studentIds?.includes(studentId)) continue
    const courseKey = classRecord.course.toLocaleLowerCase()
    if (takenCourses.has(courseKey)) continue
    takenCourses.add(courseKey)
    const course = courses.find((record) => record.name.toLocaleLowerCase() === courseKey)
    sks += Number(course?.sks) || 0
  }

  return { sks, takenCourses }
}

function getLecturerLoad(lecturerName, classRecords, courses, excludedClassId) {
  return classRecords
    .filter((classRecord) => classRecord.id !== excludedClassId
      && classRecord.lecturer === lecturerName)
    .reduce((total, classRecord) => {
      const course = courses.find((record) => record.name === classRecord.course)
      return total + (Number(course?.sks) || 0)
    }, 0)
}

function initialValues(record, courses) {
  const course = courses.find((item) => item.name === record?.course)
  return record
    ? {
      ...record,
      courseId: course?.id || '',
      studentIds: Array.isArray(record.studentIds) ? record.studentIds : [],
    }
    : {
      code: '',
      courseId: '',
      lecturer: '',
      studentIds: [],
      day: 'Senin',
      time: '',
      room: '',
      capacity: '30',
      status: 'Aktif',
    }
}

export function ClassManagement() {
  const classesQuery = useAcademicRecords('classes')
  const coursesQuery = useAcademicRecords('courses')
  const lecturersQuery = useAcademicRecords('lecturers')
  const studentsQuery = useAcademicRecords('students')
  const createClass = useCreateAcademicRecord('classes')
  const updateClass = useUpdateAcademicRecord('classes')
  const deleteClass = useDeleteAcademicRecord('classes')
  const classes = classesQuery.data || emptyRecords
  const courses = coursesQuery.data || emptyRecords
  const lecturers = lecturersQuery.data || emptyRecords
  const students = studentsQuery.data || emptyRecords
  const [search, setSearch] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [modal, setModal] = useState(null)
  const [notice, setNotice] = useState('')
  const [mutationError, setMutationError] = useState('')
  const isPending = classesQuery.isPending || coursesQuery.isPending
    || lecturersQuery.isPending || studentsQuery.isPending
  const isMutating = createClass.isPending || updateClass.isPending || deleteClass.isPending
  const queryError = classesQuery.error || coursesQuery.error || lecturersQuery.error || studentsQuery.error
  const filteredClasses = useMemo(() => {
    const normalizedSearch = search.toLocaleLowerCase()
    return classes.filter((classRecord) =>
      [classRecord.code, classRecord.course, classRecord.lecturer, classRecord.day]
        .some((value) => String(value || '').toLocaleLowerCase().includes(normalizedSearch)),
    )
  }, [classes, search])
  const totalPages = Math.max(1, Math.ceil(filteredClasses.length / pageSize))
  const page = Math.min(currentPage, totalPages)
  const visibleClasses = filteredClasses.slice((page - 1) * pageSize, page * pageSize)

  async function saveClass(values) {
    setMutationError('')
    try {
      if (modal.mode === 'edit') {
        await updateClass.mutateAsync({ id: modal.record.id, values })
      } else {
        await createClass.mutateAsync(values)
      }
      setNotice(`Kelas berhasil ${modal.mode === 'edit' ? 'diperbarui' : 'ditambahkan'}.`)
      setModal(null)
    } catch (requestError) {
      setMutationError(requestError.message)
    }
  }

  async function removeClass(classRecord) {
    const confirmed = await confirmAction({
      title: 'Hapus kelas?',
      text: `Kelas ${classRecord.code} dan daftar pesertanya akan dihapus.`,
      confirmButtonText: 'Ya, hapus',
      icon: 'warning',
    })
    if (!confirmed) return

    setMutationError('')
    try {
      await deleteClass.mutateAsync(classRecord.id)
      setNotice(`Kelas ${classRecord.code} berhasil dihapus.`)
    } catch (requestError) {
      setMutationError(requestError.message)
    }
  }

  function openEditor(nextModal) {
    setMutationError('')
    setNotice('')
    setModal(nextModal)
  }

  return (
    <div className="admin-student-page class-management-page">
      <PageHeading
        action={<ActionButton disabled={isPending || Boolean(queryError)} onClick={() => openEditor({ mode: 'add' })}>+ Buat Kelas</ActionButton>}
        description="Atur mata kuliah, dosen pengampu, jadwal, dan mahasiswa peserta kelas."
        eyebrow="DATA AKADEMIK"
        title="Pengelolaan Kelas"
      />
      {queryError && <p className="form-error" role="alert">{queryError.message}</p>}
      {mutationError && !modal && <p className="form-error" role="alert">{mutationError}</p>}
      {notice && <p className="success-message" role="status">{notice}<button aria-label="Tutup notifikasi" onClick={() => setNotice('')} type="button">×</button></p>}
      <section className="panel class-management-panel">
        <div className="catalog-toolbar">
          <label className="catalog-search">
            <span className="sr-only">Cari kelas</span>
            <input
              onChange={(event) => { setSearch(event.target.value); setCurrentPage(1) }}
              placeholder="Cari kode kelas, mata kuliah, atau dosen"
              value={search}
            />
          </label>
        </div>
        {isPending && <p className="empty-state" role="status">Memuat data kelas, mata kuliah, dosen, dan mahasiswa...</p>}
        {!isPending && !queryError && (
          <div className="table-scroll admin-student-table catalog-table">
            <table>
              <thead>
                <tr>
                  <th>Kode Kelas</th>
                  <th>Mata Kuliah</th>
                  <th>Dosen</th>
                  <th>Jadwal</th>
                  <th>Mahasiswa / SKS Diambil</th>
                  <th>Kapasitas</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visibleClasses.map((classRecord) => {
                  const course = courses.find((item) => item.name === classRecord.course)
                  const classStudents = (classRecord.studentIds || [])
                    .map((studentId) => students.find((student) => student.id === studentId))
                    .filter(Boolean)

                  return (
                    <tr key={classRecord.id}>
                      <td>{classRecord.code}</td>
                      <td>{classRecord.course}<small className="class-table-secondary">{course?.sks || 0} SKS</small></td>
                      <td>{classRecord.lecturer}</td>
                      <td>{classRecord.day}<small className="class-table-secondary">{classRecord.time} · {classRecord.room}</small></td>
                      <td>
                        {classStudents.length === 0
                          ? <span className="class-table-secondary">Belum ada peserta</span>
                          : <ul className="class-student-list">
                            {classStudents.map((student) => (
                              <li key={student.id}>
                                <span>{student.name}</span>
                                <strong>{getStudentLoad(student.id, classes, courses).sks}/{MAX_STUDENT_SKS} SKS</strong>
                              </li>
                            ))}
                          </ul>}
                      </td>
                      <td>{classStudents.length}/{classRecord.capacity}</td>
                      <td><StatusBadge inactive={classRecord.status !== 'Aktif'}>{classRecord.status}</StatusBadge></td>
                      <td className="table-actions">
                        <button className="edit-button" onClick={() => openEditor({ mode: 'edit', record: classRecord })} type="button">Edit</button>
                        <button className="delete-button" onClick={() => removeClass(classRecord)} type="button">Hapus</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {filteredClasses.length === 0 && <p className="empty-state">Tidak ada kelas yang sesuai dengan pencarian.</p>}
          </div>
        )}
        {!isPending && !queryError && (
          <Pagination currentPage={page} onPageChange={setCurrentPage} pageSize={pageSize} totalItems={filteredClasses.length} />
        )}
      </section>
      {modal && (
        <ClassEditor
          classRecords={classes}
          courses={courses}
          error={mutationError}
          isMutating={isMutating}
          lecturers={lecturers}
          modal={modal}
          onClose={() => setModal(null)}
          onSave={saveClass}
          students={students}
        />
      )}
    </div>
  )
}

function ClassEditor({ classRecords, courses, error, isMutating, lecturers, modal, onClose, onSave, students }) {
  const [values, setValues] = useState(() => initialValues(modal.record, courses))
  const [formError, setFormError] = useState('')
  const selectedCourse = courses.find((course) => course.id === values.courseId)
  const assignedLecturer = lecturers.find((lecturer) =>
    lecturer.name === selectedCourse?.lecturer && lecturer.status === 'Aktif')
  const lecturerOptions = assignedLecturer ? [assignedLecturer] : []
  const lecturerLoad = selectedCourse
    ? getLecturerLoad(selectedCourse.lecturer, classRecords, courses, modal.record?.id) + Number(selectedCourse.sks)
    : 0

  function changeCourse(courseId) {
    const course = courses.find((item) => item.id === courseId)
    setValues((current) => ({ ...current, courseId, lecturer: course?.lecturer || '' }))
    setFormError('')
  }

  function toggleStudent(studentId) {
    setValues((current) => ({
      ...current,
      studentIds: current.studentIds.includes(studentId)
        ? current.studentIds.filter((id) => id !== studentId)
        : [...current.studentIds, studentId],
    }))
    setFormError('')
  }

  async function submit(event) {
    event.preventDefault()
    setFormError('')
    const course = courses.find((item) => item.id === values.courseId)
    if (!course || course.status !== 'Aktif') {
      setFormError('Pilih mata kuliah aktif yang terdaftar.')
      return
    }
    if (!assignedLecturer || values.lecturer !== course.lecturer) {
      setFormError('Dosen pengampu harus sesuai dengan dosen yang tercatat pada mata kuliah.')
      return
    }
    if (values.studentIds.length > Number(values.capacity)) {
      setFormError('Jumlah mahasiswa melebihi kapasitas kelas.')
      return
    }
    if (lecturerLoad > MAX_LECTURER_SKS) {
      setFormError(`Beban dosen akan menjadi ${lecturerLoad} SKS; batas maksimalnya ${MAX_LECTURER_SKS} SKS.`)
      return
    }
    for (const studentId of values.studentIds) {
      const load = getStudentLoad(studentId, classRecords, courses, modal.record?.id)
      if (load.takenCourses.has(course.name.toLocaleLowerCase())) {
        const student = students.find((item) => item.id === studentId)
        setFormError(`${student?.name || 'Mahasiswa'} sudah terdaftar pada kelas mata kuliah ini.`)
        return
      }
      const total = load.sks + Number(course.sks)
      if (total > MAX_STUDENT_SKS) {
        const student = students.find((item) => item.id === studentId)
        setFormError(`Total SKS ${student?.name || 'mahasiswa'} akan menjadi ${total}; batas maksimalnya ${MAX_STUDENT_SKS} SKS.`)
        return
      }
    }

    await onSave({
      code: values.code.trim(),
      course: course.name,
      lecturer: assignedLecturer.name,
      studentIds: values.studentIds,
      day: values.day,
      time: values.time.trim(),
      room: values.room.trim(),
      capacity: Number(values.capacity),
      status: values.status,
    })
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <section
        aria-labelledby="class-editor-title"
        aria-modal="true"
        className="detail-modal class-editor-modal"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="panel-heading">
          <div>
            <p className="eyebrow">KELOLA KELAS</p>
            <h2 id="class-editor-title">{modal.mode === 'edit' ? 'Edit Kelas' : 'Buat Kelas'}</h2>
          </div>
          <button aria-label="Tutup dialog" className="modal-close" onClick={onClose} type="button">×</button>
        </div>
        {(formError || error) && <p className="form-error" role="alert">{formError || error}</p>}
        <form className="student-form" onSubmit={submit}>
          <div className="form-grid">
            <label>Kode Kelas
              <input onChange={(event) => setValues((current) => ({ ...current, code: event.target.value }))} required value={values.code} />
            </label>
            <label>Mata Kuliah
              <select onChange={(event) => changeCourse(event.target.value)} required value={values.courseId}>
                <option disabled value="">Pilih mata kuliah</option>
                {courses.filter((course) => course.status === 'Aktif').map((course) => (
                  <option key={course.id} value={course.id}>{course.code} · {course.name} ({course.sks} SKS)</option>
                ))}
              </select>
            </label>
            <label>Dosen Pengampu
              <select disabled={!selectedCourse || lecturerOptions.length === 0} onChange={(event) => setValues((current) => ({ ...current, lecturer: event.target.value }))} required value={values.lecturer}>
                <option disabled value="">Pilih dosen</option>
                {lecturerOptions.map((lecturer) => (
                  <option key={lecturer.id} value={lecturer.name}>{lecturer.name}</option>
                ))}
              </select>
            </label>
            <label>Hari
              <select onChange={(event) => setValues((current) => ({ ...current, day: event.target.value }))} required value={values.day}>
                {weekdays.map((day) => <option key={day} value={day}>{day}</option>)}
              </select>
            </label>
            <label>Waktu (HH:MM-HH:MM)
              <input onChange={(event) => setValues((current) => ({ ...current, time: event.target.value }))} placeholder="08:00-10:30" required value={values.time} />
            </label>
            <label>Ruang
              <input onChange={(event) => setValues((current) => ({ ...current, room: event.target.value }))} required value={values.room} />
            </label>
            <label>Kapasitas mahasiswa
              <input max="100" min="1" onChange={(event) => setValues((current) => ({ ...current, capacity: event.target.value }))} required type="number" value={values.capacity} />
            </label>
            <label>Status
              <select onChange={(event) => setValues((current) => ({ ...current, status: event.target.value }))} value={values.status}>
                <option value="Aktif">Aktif</option>
                <option value="Tidak Aktif">Tidak Aktif</option>
              </select>
            </label>
          </div>

          {selectedCourse && (
            <div className="class-load-summary" role="status">
              <span>{selectedCourse.name}: {selectedCourse.sks} SKS</span>
              <span>Beban dosen setelah kelas ini: {lecturerLoad}/{MAX_LECTURER_SKS} SKS</span>
            </div>
          )}

          <fieldset className="class-student-selection">
            <legend>Mahasiswa peserta ({values.studentIds.length}/{values.capacity || 0})</legend>
            {students.length === 0
              ? <p className="muted">Belum ada data mahasiswa.</p>
              : <div className="class-student-options">
                {students.map((student) => {
                  const isSelected = values.studentIds.includes(student.id)
                  const currentLoad = getStudentLoad(student.id, classRecords, courses, modal.record?.id)
                  const repeatsCourse = Boolean(selectedCourse
                    && currentLoad.takenCourses.has(selectedCourse.name.toLocaleLowerCase()))
                  const projectedLoad = currentLoad.sks
                    + (isSelected && selectedCourse && !repeatsCourse
                      ? Number(selectedCourse.sks)
                      : 0)
                  const disabled = !isSelected && (!selectedCourse || repeatsCourse || projectedLoad > MAX_STUDENT_SKS)

                  return (
                    <label className={`class-student-option ${disabled ? 'is-disabled' : ''}`} key={student.id}>
                      <input
                        checked={isSelected}
                        disabled={disabled}
                        onChange={() => toggleStudent(student.id)}
                        type="checkbox"
                      />
                      <span className="class-student-option-name">{student.name}<small>{student.nim}</small></span>
                      <strong>{projectedLoad}/{MAX_STUDENT_SKS} SKS</strong>
                    </label>
                  )
                })}
              </div>}
          </fieldset>

          <div className="modal-actions">
            <button className="secondary-button" disabled={isMutating} onClick={onClose} type="button">Batal</button>
            <ActionButton disabled={isMutating} type="submit">{isMutating ? 'Menyimpan...' : 'Simpan Kelas'}</ActionButton>
          </div>
        </form>
      </section>
    </div>
  )
}
