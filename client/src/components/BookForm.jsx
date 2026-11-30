// Form to add a book (POST) or edit an existing one (PUT)
import { useEffect, useState } from 'react';
import { GENRES } from './BookControls.jsx';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY = { title: '', author: '', year: '', genre: 'fiction', read: false, rating: '', tags: '' };

export default function BookForm({ editing, authors, onSubmit, onCancel }) {
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Fill the form when a book is selected for editing
  useEffect(() => {
    setError(null);
    setForm(
      editing
        ? { ...editing, author: editing.author?.id ?? '', rating: editing.rating ?? '', tags: editing.tags.join(', ') }
        : EMPTY
    );
  }, [editing]);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const book = {
      title: form.title,
      author: form.author,
      year: form.year === '' ? undefined : Number(form.year),
      genre: form.genre,
      read: form.read,
      rating: form.rating === '' ? null : Number(form.rating),
      // comma-separated input → array; empty pieces are dropped
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
    };
    try {
      await onSubmit(book); // the parent waits for the server before updating the screen
      if (!editing) setForm(EMPTY);
    } catch (err) {
      setError(err); // server message + details
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <strong>{editing ? `Edit "${editing.title}"` : 'Add a book'}</strong>
      <input placeholder="Title" value={form.title} onChange={set('title')} />
      <select value={form.author} onChange={set('author')}>
        <option value="">Choose author…</option>
        {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <input placeholder="Year" type="number" value={form.year} onChange={set('year')} style={{ width: '6rem' }} />
      <select value={form.genre} onChange={set('genre')}>
        {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
      </select>
      <label><input type="checkbox" checked={form.read} onChange={set('read')} /> Read</label>
      <select value={form.rating} onChange={set('rating')}>
        <option value="">No rating</option>
        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <input placeholder="Tags (comma separated)" value={form.tags} onChange={set('tags')} />
      <button type="submit" disabled={submitting}>{submitting ? 'Saving…' : editing ? 'Save' : 'Add'}</button>
      {editing && <button type="button" onClick={onCancel}>Cancel</button>}
      <div style={{ width: '100%' }}><ErrorMessage error={error} /></div>
    </form>
  );
}
