export function DashboardBarChart({
  title,
  description,
  data,
  loading,
  error,
  variant,
}) {
  const maximum = Math.max(...data.map(({ value }) => value), 1)

  return (
    <section aria-label={title} className="panel dashboard-chart">
      <div className="dashboard-chart-heading">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>

      {loading ? (
        <p className="chart-message" role="status">Memuat grafik...</p>
      ) : error ? (
        <p className="chart-message form-error" role="alert">
          {error.message}
        </p>
      ) : data.length === 0 ? (
        <p className="chart-message" role="status">
          Belum ada data untuk ditampilkan.
        </p>
      ) : (
        <div className="dashboard-chart-bars">
          {data.map(({ label, value }) => (
            <div className="dashboard-chart-row" key={label}>
              <div className="dashboard-chart-label">
                <span>{label}</span>
                <strong>{value}</strong>
              </div>

              <div
                aria-label={`${label}: ${value}`}
                aria-valuemax={maximum}
                aria-valuemin="0"
                aria-valuenow={value}
                className="dashboard-chart-track"
                role="meter"
              >
                <span
                  className={`dashboard-chart-fill ${variant}`}
                  style={{ width: `${(value / maximum) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}