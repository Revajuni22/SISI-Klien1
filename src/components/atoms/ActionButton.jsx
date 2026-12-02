export function ActionButton({ className = 'primary-button', type = 'button', ...props }) {
  return <button className={className} type={type} {...props} />
}
