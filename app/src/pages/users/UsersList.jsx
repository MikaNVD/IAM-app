import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../../api/odata';
import ConfirmDialog from '../../components/shared/ConfirmDialog';

const TYPES = ['employee','partner','public','customer'];

export default function UsersList() {
  const nav = useNavigate();
  const [users,    setUsers]   = useState([]);
  const [loading,  setLoading] = useState(true);
  const [error,    setError]   = useState(null);
  const [search,   setSearch]  = useState('');
  const [status,   setStatus]  = useState('Active');
  const [type,     setType]    = useState('');
  const [country,  setCountry] = useState('');
  const [company,  setCompany] = useState('');
  const [target,   setTarget]  = useState(null);
  const [deleting, setDeleting]= useState(false);

  async function load(overrides = {}) {
    const s  = overrides.status  !== undefined ? overrides.status  : status;
    const t  = overrides.type    !== undefined ? overrides.type    : type;
    const c  = overrides.country !== undefined ? overrides.country : country;
    const co = overrides.company !== undefined ? overrides.company : company;
    const q  = overrides.search  !== undefined ? overrides.search  : search;

    setLoading(true); setError(null);
    try {
      const f = [];
      if (s)  f.push(`status eq '${s}'`);
      if (t)  f.push(`userType eq '${t}'`);
      if (c)  f.push(`contains(country,'${c}')`);
      if (co) f.push(`contains(company,'${co}')`);
      if (q)  f.push(`(contains(lastName,'${q}') or contains(email,'${q}') or contains(loginName,'${q}'))`);
      const p = { '$orderby': 'lastName asc', '$top': '200' };
      if (f.length) p['$filter'] = f.join(' and ');
      setUsers(await api.getList('Users', p));
    } catch(e) { setError(e.message); }
    finally    { setLoading(false); }
  }

  useEffect(() => { load(); }, []); // eslint-disable-line

  function handleClear() {
    setSearch(''); setStatus('Active'); setType(''); setCountry(''); setCompany('');
    load({ search: '', status: 'Active', type: '', country: '', company: '' });
  }

  async function doDelete() {
    setDeleting(true);
    try   { await api.remove('Users', target.ID); setTarget(null); load(); }
    catch (e) { setError(e.message); }
    finally   { setDeleting(false); }
  }

  const fullName = u => `${u.lastName}${u.firstName ? ', '+u.firstName : ''}`;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Users</div>
          <div className="page-subtitle">Manage IAS user accounts</div>
        </div>
        <button className="btn btn-primary" onClick={() => nav('/users/create')}>+ Create User</button>
      </div>

      {error && <div className="error-msg">{error}</div>}

      <div className="card">
        <form className="filter-bar" onSubmit={e => { e.preventDefault(); load(); }}>
          <div className="form-group" style={{ flex: '1 1 180px' }}>
            <label className="form-label">Search</label>
            <input
              className="form-control"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Name, email, login…"
            />
          </div>
          <div className="form-group" style={{ flex: '0 0 130px' }}>
            <label className="form-label">Status</label>
            <select className="form-control" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">All</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
          <div className="form-group" style={{ flex: '0 0 130px' }}>
            <label className="form-label">Type</label>
            <select className="form-control" value={type} onChange={e => setType(e.target.value)}>
              <option value="">All</option>
              {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ flex: '0 0 110px' }}>
            <label className="form-label">Country</label>
            <input
              className="form-control"
              value={country}
              onChange={e => setCountry(e.target.value)}
              placeholder="DE"
            />
          </div>
          <div className="form-group" style={{ flex: '0 0 130px' }}>
            <label className="form-label">Company</label>
            <input
              className="form-control"
              value={company}
              onChange={e => setCompany(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: 6, alignSelf: 'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm">Apply</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleClear}>Clear</button>
          </div>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead><tr>
              <th>ID</th><th>Name</th><th>Email</th><th>Login</th><th>Type</th><th>Status</th><th>Actions</th>
            </tr></thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="empty-state">Loading…</td></tr>}
              {!loading && !users.length && <tr><td colSpan={7} className="empty-state">No users found.</td></tr>}
              {!loading && users.map(u => (
                <tr key={u.ID}>
                  <td><span className="text-mono text-faint">{u.ID}</span></td>
                  <td>{fullName(u)}</td>
                  <td className="text-muted">{u.email}</td>
                  <td><span className="text-mono text-sm">{u.loginName}</span></td>
                  <td><span className="badge badge-blue">{u.userType}</span></td>
                  <td><span className={`badge ${u.status === 'Active' ? 'badge-green' : 'badge-gray'}`}>{u.status}</span></td>
                  <td>
                    <div className="actions-cell">
                      <button className="btn btn-secondary btn-sm" onClick={() => nav(`/users/${u.ID}/edit`)}>Edit</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => setTarget(u)}>✕</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {target && (
        <ConfirmDialog
          title="User"
          name={fullName(target)}
          onConfirm={doDelete}
          onCancel={() => setTarget(null)}
          loading={deleting}
        />
      )}
    </div>
  );
}