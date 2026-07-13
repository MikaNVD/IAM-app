import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../../api/odata';
import ConfirmDialog from '../../components/shared/ConfirmDialog';

export default function GroupsList() {
  const nav = useNavigate();
  const [groups,   setGroups]   = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  const [sName,    setSName]    = useState('');
  const [sDisplay, setSDisplay] = useState('');
  const [target,   setTarget]   = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true); setError(null);
    try {
      const f = [];
      if (sName)    f.push(`contains(name,'${sName}')`);
      if (sDisplay) f.push(`contains(displayName,'${sDisplay}')`);
      const p = { '$orderby':'displayName asc', '$top':'200' };
      if (f.length) p['$filter'] = f.join(' and ');
      setGroups(await api.getList('Groups', p));
    } catch(e) { setError(e.message); }
    finally    { setLoading(false); }
  }

  useEffect(() => { load(); }, []); // eslint-disable-line

  async function doDelete() {
    setDeleting(true);
    try   { await api.remove('Groups', target.ID); setTarget(null); load(); }
    catch (e) { setError(e.message); }
    finally   { setDeleting(false); }
  }

  return (
    <div>
      <div className="page-header">
        <div><div className="page-title">Groups</div><div className="page-subtitle">Manage IAS user groups</div></div>
        <button className="btn btn-primary" onClick={()=>nav('/groups/create')}>+ Create Group</button>
      </div>

      {error && <div className="error-msg">{error}</div>}

      <div className="card">
        <form className="filter-bar" onSubmit={e=>{e.preventDefault();load();}}>
          <div className="form-group" style={{ flex:'1 1 180px' }}>
            <label className="form-label">Name</label>
            <input className="form-control" value={sName} onChange={e=>setSName(e.target.value)} placeholder="e.g. admins" />
          </div>
          <div className="form-group" style={{ flex:'1 1 180px' }}>
            <label className="form-label">Display Name</label>
            <input className="form-control" value={sDisplay} onChange={e=>setSDisplay(e.target.value)} placeholder="e.g. Administrators" />
          </div>
          <div style={{ display:'flex', gap:6, alignSelf:'flex-end' }}>
            <button type="submit" className="btn btn-primary btn-sm">Apply</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={()=>{setSName('');setSDisplay('');}}>Clear</button>
          </div>
        </form>

        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>ID</th><th>Name</th><th>Display Name</th><th>Description</th><th>Actions</th></tr></thead>
            <tbody>
              {loading && <tr><td colSpan={5} className="empty-state">Loading…</td></tr>}
              {!loading && !groups.length && <tr><td colSpan={5} className="empty-state">No groups found.</td></tr>}
              {!loading && groups.map(g=>(
                <tr key={g.ID}>
                  <td><span className="text-mono text-faint">{g.ID}</span></td>
                  <td><span className="text-mono text-accent">{g.name}</span></td>
                  <td>{g.displayName}</td>
                  <td className="text-muted text-sm">{g.description||'—'}</td>
                  <td>
                    <div className="actions-cell">
                      <button className="btn btn-secondary btn-sm" onClick={()=>nav(`/groups/${g.ID}/edit`)}>Edit</button>
                      <button className="btn btn-ghost btn-sm"     onClick={()=>setTarget(g)}>✕</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {target && (
        <ConfirmDialog title="Group" name={`${target.displayName} (${target.name})`}
          onConfirm={doDelete} onCancel={()=>setTarget(null)} loading={deleting} />
      )}
    </div>
  );
}