export function StatusBadge({ children, inactive = false }) {
  return <span className={`status-pill ${inactive ? 'status-inactive' : ''}`}>{children}</span>
}
