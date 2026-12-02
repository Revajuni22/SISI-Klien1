import Swal from 'sweetalert2'

export async function confirmAction({
  title,
  text,
  confirmButtonText = 'Ya, lanjutkan',
  icon = 'warning',
}) {
  const result = await Swal.fire({
    title,
    text,
    icon,
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText: 'Batal',
    reverseButtons: true,
    focusCancel: true,
  })

  return result.isConfirmed
}
