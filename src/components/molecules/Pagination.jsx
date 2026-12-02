export function Pagination({ currentPage, totalItems, pageSize, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const firstItem = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1
  const lastItem = Math.min(currentPage * pageSize, totalItems)

  return (
    <nav aria-label="Navigasi halaman tabel" className="table-pagination">
      <span>Menampilkan {firstItem}-{lastItem} dari {totalItems} data</span>
      <div className="table-pagination-controls">
        <button
          disabled={currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
          type="button"
        >
          Sebelumnya
        </button>
        <span aria-live="polite">Halaman {currentPage} dari {totalPages}</span>
        <button
          disabled={currentPage === totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          type="button"
        >
          Berikutnya
        </button>
      </div>
    </nav>
  )
}
