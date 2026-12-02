import { useState } from 'react'
import { ActionButton } from '../../components/atoms/ActionButton.jsx'
import { PageHeading } from '../../components/molecules/PageHeading.jsx'
import { StudentTable } from '../../components/organisms/StudentTable.jsx'
import {
  useCreateAcademicRecord,
  useDeleteAcademicRecord,
  useStudents,
  useUpdateAcademicRecord,
} from '../../utils/academicQueries.js'
import { confirmAction } from '../../utils/swalHelper.js'
import { toastError, toastSuccess } from '../../utils/toastHelper.js'
import { MahasiswaModal } from './MahasiswaModal.jsx'

export function Mahasiswa() {
  const { data: mahasiswa = [], error: queryError, isPending } = useStudents()
  const createStudent = useCreateAcademicRecord('students')
  const updateStudent = useUpdateAcademicRecord('students')
  const deleteStudent = useDeleteAcademicRecord('students')
  const [isModalOpen, setModalOpen] = useState(false)
  const [selectedMahasiswa, setSelectedMahasiswa] = useState(null)

  function bukaModalTambah() {
    setSelectedMahasiswa(null)
    setModalOpen(true)
  }

  function bukaModalEdit(data) {
    setSelectedMahasiswa(data)
    setModalOpen(true)
  }

  function tutupModal() {
    setModalOpen(false)
    setSelectedMahasiswa(null)
  }

  async function handleSubmit(formMahasiswa) {
    const nimDuplikat = mahasiswa.some((data) =>
      data.nim.toLowerCase() === formMahasiswa.nim.toLowerCase()
      && data.id !== selectedMahasiswa?.id,
    )

    if (nimDuplikat) {
      toastError('Gagal menyimpan: NIM tersebut sudah digunakan.')
      return 'duplicate'
    }

    if (selectedMahasiswa) {
      const confirmed = await confirmAction({
        title: 'Simpan perubahan mahasiswa?',
        text: `Perubahan data ${formMahasiswa.name} akan disimpan.`,
        confirmButtonText: 'Ya, simpan perubahan',
        icon: 'question',
      })
      if (!confirmed) return
    }

    try {
      if (selectedMahasiswa) {
        await updateStudent.mutateAsync({ id: selectedMahasiswa.id, values: formMahasiswa })
        toastSuccess('Perubahan mahasiswa berhasil disimpan.')
      } else {
        await createStudent.mutateAsync(formMahasiswa)
        toastSuccess('Mahasiswa berhasil ditambahkan.')
      }
      tutupModal()
      return true
    } catch (requestError) {
      toastError(`Gagal menyimpan data mahasiswa: ${requestError.message}`)
      return false
    }
  }

  async function hapusMahasiswa(id) {
    const student = mahasiswa.find((data) => data.id === id)
    const confirmed = await confirmAction({
      title: 'Hapus data mahasiswa?',
      text: `Data mahasiswa ${student?.name || ''} akan dihapus.`,
      confirmButtonText: 'Ya, hapus',
      icon: 'warning',
    })
    if (!confirmed) return

    try {
      await deleteStudent.mutateAsync(id)
      toastSuccess('Data mahasiswa berhasil dihapus.')
    } catch (requestError) {
      toastError(`Gagal menghapus data mahasiswa: ${requestError.message}`)
    }
  }

  return (
    <div className="admin-student-page">
      <PageHeading
        action={<ActionButton onClick={bukaModalTambah}>+ Tambah Mahasiswa</ActionButton>}
        title="Daftar Mahasiswa"
      />
      {queryError && <p className="form-error" role="alert">{queryError.message}</p>}
      {!queryError && (
        <StudentTable
          loading={isPending}
          students={mahasiswa}
          onDelete={hapusMahasiswa}
          onEdit={bukaModalEdit}
        />
      )}
      {isModalOpen && (
        <MahasiswaModal
          isSubmitting={createStudent.isPending || updateStudent.isPending}
          isModalOpen={isModalOpen}
          selectedMahasiswa={selectedMahasiswa}
          onClose={tutupModal}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  )
}
