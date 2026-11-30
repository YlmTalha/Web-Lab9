// Shows the server's message and, for a 400 validation error, every detail
export default function ErrorMessage({ error }) {
  if (!error) return null;
  return (
    <div className="error">
      {error.message}
      {error.details?.length > 0 && (
        <ul>{error.details.map((d) => <li key={d}>{d}</li>)}</ul>
      )}
    </div>
  );
}
