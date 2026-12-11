import { useEffect, useState } from 'react';
import api from '../api';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [action, setAction] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState('');
  const [resource, setResource] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const load = () => api.get('/audit-logs', { params: { action, role, resource, search, from, to, page, limit: 25 } })
    .then(({ data }) => {
      setLogs(data.logs);
      setPages(data.pagination.pages);
    })
    .catch((err) => setError(err.message));

  useEffect(load, [action, role, resource, search, from, to, page]);

  return (
    <section className="section page-section">
      <span className="eyebrow dark">SECURITY HISTORY</span>
      <h1>Audit logs</h1>
      <div className="filters"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search logs" /><input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Filter by action" /><input value={resource} onChange={(event) => setResource(event.target.value)} placeholder="Filter by resource" /><select value={role} onChange={(event) => setRole(event.target.value)}><option value="">All roles</option><option>attendee</option><option>organizer</option><option>admin</option></select><label>From<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>To<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label></div>
      {error && <p className="form-error">{error}</p>}
      {logs.length ? <div className="table-wrap"><table><thead><tr><th>Timestamp</th><th>Actor</th><th>Role</th><th>Action</th><th>Resource</th><th>Correlation ID</th></tr></thead><tbody>{logs.map((log) => <tr key={log._id}><td>{new Date(log.createdAt).toLocaleString()}</td><td>{log.actor?.name || 'Unknown'}<br /><small>{log.actor?.email}</small></td><td>{log.actorRole}</td><td>{log.action}</td><td>{log.targetResource}: {log.resourceId}</td><td><small>{log.correlationId}</small></td></tr>)}</tbody></table></div> : <div className="empty-state">No audit records match these filters.</div>}
      {pages > 1 && <div className="pagination"><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</button><span>Page {page} of {pages}</span><button disabled={page === pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </section>
  );
}
