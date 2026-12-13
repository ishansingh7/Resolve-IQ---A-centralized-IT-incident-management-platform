export default function ResourceState({ error, loading, reload, label }) {
  if (error) return <div className="error retry" role="alert">{error}<button className="text-button" type="button" onClick={reload}>Retry</button></div>;
  if (loading) return <p className="muted" role="status">Loading {label}…</p>;
  return null;
}
