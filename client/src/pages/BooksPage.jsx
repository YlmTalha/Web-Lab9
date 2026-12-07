import { useCallback, useEffect, useState } from 'react';
import * as booksApi from '../api/books.js';
import * as authorsApi from '../api/authors.js';
import BookControls, { DEFAULT_QUERY } from '../components/BookControls.jsx';
import BookList from '../components/BookList.jsx';
import BookForm from '../components/BookForm.jsx';
import StatsPanel from '../components/StatsPanel.jsx';
import AuthorPanel from '../components/AuthorPanel.jsx';
import Pagination from '../components/Pagination.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import { useAuth } from '../AuthContext.jsx';

const LIMIT = 5; // books per page

export default function BooksPage() {
  const { user, isAdmin, logout } = useAuth();
  const [query, setQuery] = useState(DEFAULT_QUERY);
  const [books, setBooks] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [authors, setAuthors] = useState([]);
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState('');

  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Load the list whenever the query changes. The cleanup aborts the previous
  // request, so an old (slow) response can never overwrite a newer one.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setListError(null);
    booksApi.listBooks({ ...query, limit: LIMIT }, controller.signal)
      .then(({ books: list, total: count }) => {
        // After deleting the last book of a page, go back one page
        if (list.length === 0 && count > 0 && query.page > 1) {
          setQuery((q) => ({ ...q, page: q.page - 1 }));
          return;
        }
        setBooks(list);
        setTotal(count);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setListError(err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query, reloadKey]);

  const loadStats = useCallback(() => {
    booksApi.getStats()
      .then((data) => { setStats(data); setStatsError(''); })
      .catch((err) => setStatsError(err.message));
  }, []);

  const loadAuthors = useCallback(() => {
    authorsApi.listAuthors()
      .then(setAuthors)
      .catch((err) => setActionError(err));
  }, []);

  useEffect(() => { loadStats(); loadAuthors(); }, [loadStats, loadAuthors]);

  // After every successful change: refresh the list (server decides filters/sort/paging) and the stats
  function afterChange() {
    setReloadKey((k) => k + 1);
    loadStats();
  }

  async function handleSubmit(book) {
    if (editing) {
      await booksApi.replaceBook(editing.id, book); // PUT
      setEditing(null);
    } else {
      await booksApi.createBook(book); // POST
    }
    afterChange();
  }

  // Runs one PATCH/DELETE and only updates the screen after the server confirms it
  async function runAction(book, action) {
    setBusyId(book.id);
    setActionError(null);
    try {
      await action();
      afterChange();
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyId(null);
    }
  }

  const replaceInList = (saved) => setBooks((prev) => prev.map((b) => (b.id === saved.id ? saved : b)));

  const toggleRead = (book) =>
    runAction(book, async () => {
      // un-reading a book also clears its rating, otherwise the server answers 400
      const changes = book.read ? { read: false, rating: null } : { read: true };
      replaceInList(await booksApi.patchBook(book.id, changes));
    });

  const rate = (book, value) =>
    runAction(book, async () => {
      replaceInList(await booksApi.patchBook(book.id, { rating: value === '' ? null : Number(value) }));
    });

  const remove = (book) => {
    if (!window.confirm(`Delete "${book.title}"?`)) return;
    return runAction(book, async () => {
      await booksApi.deleteBook(book.id);
      setBooks((prev) => prev.filter((b) => b.id !== book.id));
      if (editing?.id === book.id) setEditing(null);
    });
  };

  async function addAuthor(author) {
    await authorsApi.createAuthor(author);
    loadAuthors();
  }

  // Admin only on the server; a non-admin would get the server's 403 message
  // (Server'da sadece admin; admin olmayan biri server'ın 403 mesajını görür)
  async function renameAuthor(author, name) {
    const saved = await authorsApi.updateAuthor(author.id, { name });
    setAuthors((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
    setReloadKey((k) => k + 1); // book rows show the author's name (kitap satırları yazar adını gösterir)
  }

  async function removeAuthor(author) {
    await authorsApi.deleteAuthor(author.id); // throws the 409 message if the author has books
    setAuthors((prev) => prev.filter((a) => a.id !== author.id));
    if (query.author === author.id) setQuery({ ...query, author: '', page: 1 });
  }

  return (
    <main>
      <header className="userbar">
        <h1>Reading List</h1>
        <div>
          Signed in as <strong>{user.email}</strong> ({user.role}){' '}
          <button onClick={() => logout()}>Log out</button>
        </div>
      </header>

      <section>
        <StatsPanel stats={stats} error={statsError} />
      </section>

      <section>
        <BookForm editing={editing} authors={authors} onSubmit={handleSubmit} onCancel={() => setEditing(null)} />
      </section>

      <section>
        <BookControls query={query} authors={authors} onChange={setQuery} />
        <ErrorMessage error={actionError} />
        <BookList
          books={books}
          loading={loading}
          error={listError}
          busyId={busyId}
          onEdit={setEditing}
          onToggleRead={toggleRead}
          onRate={rate}
          onDelete={remove}
        />
        <Pagination page={query.page} limit={LIMIT} total={total} onPage={(page) => setQuery({ ...query, page })} />
      </section>

      <section>
        <AuthorPanel authors={authors} isAdmin={isAdmin} onAdd={addAuthor} onRename={renameAuthor} onDelete={removeAuthor} />
      </section>
    </main>
  );
}
