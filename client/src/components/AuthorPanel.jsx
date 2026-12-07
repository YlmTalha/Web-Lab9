// Small form to add an author, and the list of authors with a delete button
import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

export default function AuthorPanel({ authors, isAdmin, onAdd, onRename, onDelete }) {
  const [name, setName] = useState('');
  const [born, setBorn] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onAdd({ name, ...(born === '' ? {} : { born: Number(born) }) });
      setName('');
      setBorn('');
    } catch (err) {
      setError(err);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRename(author) {
    const name = window.prompt('New name for this author', author.name);
    if (name === null || name.trim() === author.name) return;
    setBusyId(author.id);
    setError(null);
    try {
      await onRename(author, name);
    } catch (err) {
      setError(err); // e.g. 403 or a duplicate name (örn. 403 ya da aynı isim)
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(author) {
    if (!window.confirm(`Delete author "${author.name}"?`)) return;
    setBusyId(author.id);
    setError(null);
    try {
      await onDelete(author); // a 409 (author still has books) shows its message below
    } catch (err) {
      setError(err);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <form onSubmit={handleSubmit}>
        <strong>Add an author</strong>
        <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Born (optional)" type="number" value={born} onChange={(e) => setBorn(e.target.value)} style={{ width: '8rem' }} />
        <button type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Add author'}</button>
      </form>
      <ErrorMessage error={error} />
      <ul className="authors">
        {authors.map((a) => (
          <li key={a.id}>
            {a.name}{a.born ? ` (${a.born})` : ''}{' '}
            {/* Only administrators see these buttons; the server enforces the same rule
                (Bu butonları sadece yöneticiler görür; aynı kuralı server da uygular) */}
            {isAdmin && (
              <>
                <button disabled={busyId === a.id} onClick={() => handleRename(a)}>Edit</button>{' '}
                <button disabled={busyId === a.id} onClick={() => handleDelete(a)}>Delete</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
