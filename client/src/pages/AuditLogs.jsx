import { useEffect, useState } from 'react';
import api from '../api';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [action, setAction] = useState('');
  const [role, setRole] = useState('');
  const [error, setError] = useState('');

  const load = () => api.get('/audit-logs', { params: { action, role } })
    .then(({ data }) => setLogs(data.logs))
    .catch((err) => setError(err.message));

  useEffect(load, [action, role]);

  return (
    <section className="section page-section">
      <span className="eyebrow dark">SECURITY HISTORY</span>
      <h1>Audit logs</h1>
      <div className="filters"><input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Filter by action" /><select value={role} onChange={(event) => setRole(event.target.value)}><option value="">All roles</option><option>attendee</option><option>organizer</option><option>admin</option></select></div>
      {error && <p className="form-error">{error}</p>}
      {logs.length ? <div className="table-wrap"><table><thead><tr><th>Timestamp</th><th>Actor</th><th>Role</th><th>Action</th><th>Resource</th><th>Correlation ID</th></tr></thead><tbody>{logs.map((log) => <tr key={log._id}><td>{new Date(log.createdAt).toLocaleString()}</td><td>{log.actor?.name || 'Unknown'}<br /><small>{log.actor?.email}</small></td><td>{log.actorRole}</td><td>{log.action}</td><td>{log.targetResource}: {log.resourceId}</td><td><small>{log.correlationId}</small></td></tr>)}</tbody></table></div> : <div className="empty-state">No audit records match these filters.</div>}
    </section>
  );
}
