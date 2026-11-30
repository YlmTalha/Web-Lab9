// Search, filter and sort controls. Every change becomes a new server request in App.
export const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other'];
export const DEFAULT_QUERY = { q: '', genre: '', read: '', author: '', tag: '', sort: 'createdAt', order: 'asc', page: 1 };

export default function BookControls({ query, authors, onChange }) {
  // Immutable update: build a new query object; a new filter starts again at page 1
  const set = (key) => (e) => onChange({ ...query, [key]: e.target.value, page: 1 });

  return (
    <div className="controls">
      <input placeholder="Search title" value={query.q} onChange={set('q')} />
      <select value={query.genre} onChange={set('genre')}>
        <option value="">All genres</option>
        {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
      </select>
      <select value={query.author} onChange={set('author')}>
        <option value="">All authors</option>
        {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <select value={query.read} onChange={set('read')}>
        <option value="">Read + unread</option>
        <option value="true">Read</option>
        <option value="false">Unread</option>
      </select>
      <input placeholder="Tag" value={query.tag} onChange={set('tag')} style={{ width: '6rem' }} />
      <select value={query.sort} onChange={set('sort')}>
        <option value="createdAt">Date added</option>
        <option value="title">Title</option>
        <option value="year">Year</option>
        <option value="rating">Rating</option>
      </select>
      <select value={query.order} onChange={set('order')}>
        <option value="asc">Ascending</option>
        <option value="desc">Descending</option>
      </select>
      <button type="button" onClick={() => onChange(DEFAULT_QUERY)}>Reset filters</button>
    </div>
  );
}
