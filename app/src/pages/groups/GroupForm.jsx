import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import * as api from '../../api/odata';
import FormField from '../../components/shared/FormField';

const EMPTY = { name:'', displayName:'', description:'' };

function validate(d, mode) {
  const e = {};
  if (mode==='create' && !d.name?.trim()) e.name = 'Required';
  if (!d.displayName?.trim()) e.displayName = 'Required';
  return e;
}

export default function GroupForm({ mode }) {
  const nav = useNavigate();
  const { id } = useParams();
  const [form,     setForm]     = useState(EMPTY);
  const [errors,   setErrors]   = useState({});
  const [loading,  setLoading]  = useState(mode==='edit');
  const [saving,   setSaving]   = useState(false);
  const [apiError, setApiError] = useState(null);
  const [members,  setMembers]  = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [addSel,   setAddSel]   = useState('');
  const [adding,   setAdding]   = useState(false);

  useEffect(() => {
    if (mode !== 'edit' || !id) { setLoading(false); return; }
    (async () => {
      try {
        const [group, mems, users] = await Promise.all([
          api.getOne('Groups', id),
          api.getList('GroupMembers', { '$filter':`group_ID eq '${id}'`, '$expand':'user' }),
          api.getList('Users', { '$filter':"status eq 'Active'", '$top':'200', '$orderby':'lastName asc' })
        ]);
        setForm({ name: group.name||'', displayName: group.displayName||'', description: group.description||'' });
        setMembers(mems);
        setAllUsers(users);
      } catch(e) { setApiError(e.message); }
      finally    { setLoading(false); }
    })();
  }, [mode, id]);

  function set(k, v) { setForm(f=>({...f,[k]:v})); setErrors(e=>({...e,[k]:undefined})); }

  async function submit(e) {
    e.preventDefault();
    const errs = validate(form, mode);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSaving(true); setApiError(null);
    try {
      if (mode==='create') {
        await api.create('Groups', form);
      } else {
        // name is immutable — never send it on update
        await api.update('Groups', id, { displayName: form.displayName, description: form.description });
      }
      nav('/groups');
    } catch(e) { setApiError(e.message); }
    finally    { setSaving(false); }
  }

  async function doAdd() {
    if (!addSel) return;
    setAdding(true);
    try {
      await api.action('Groups', id, 'addMember', { userID: addSel });
      setMembers(await api.getList('GroupMembers', { '$filter':`group_ID eq '${id}'`, '$expand':'user' }));
      setAddSel('');
    } catch(e) { setApiError(e.message); }
    finally    { setAdding(false); }
  }

  async function doRemove(userID) {
    try {
      await api.action('Groups', id, 'removeMember', { userID });
      setMembers(m => m.filter(x => x.user_ID !== userID));
    } catch(e) { setApiError(e.message); }
  }

  if (loading) return <div className="empty-state">Loading…</div>;

  const userName = u => `${u?.lastName||''}${u?.firstName?', '+u.firstName:''}`;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">{mode==='create'?'Create Group':'Edit Group'}</div>
          <div className="page-subtitle">
            {mode==='create' ? 'Name and ID cannot be changed after creation' : `ID: ${id}`}
          </div>
        </div>
      </div>

      {apiError && <div className="error-msg">{apiError}</div>}

      <div className={mode==='edit'?'two-col':undefined}>

        <form onSubmit={submit}>
          <div className="card">
            <div className="card-body">

              <div className="form-section">
                <div className="form-section-title">Identity</div>
                <div className="form-grid-3">
                  <FormField label="Group ID" hint={mode==='create'?'Auto-assigned by IAS':undefined}>
                    <input className="form-control" disabled value={mode==='edit'?id:''} placeholder="Auto-assigned" />
                  </FormField>
                  <FormField label="Name" required={mode==='create'} error={errors.name}
                    hint={mode==='edit'?'Immutable after creation':undefined}>
                    <input className={`form-control${errors.name?' error':''}`}
                      value={form.name} onChange={e=>set('name',e.target.value)}
                      disabled={mode==='edit'} placeholder="machine-readable-key" />
                  </FormField>
                  <FormField label="Display Name" required error={errors.displayName}>
                    <input className={`form-control${errors.displayName?' error':''}`}
                      value={form.displayName} onChange={e=>set('displayName',e.target.value)} />
                  </FormField>
                </div>
                {mode==='create' && (
                  <div className="info-msg">⚠ Name and ID cannot be changed after the group is created.</div>
                )}
              </div>

              <div className="form-section" style={{ marginBottom:0 }}>
                <div className="form-section-title">Details</div>
                <FormField label="Description">
                  <textarea className="form-control" rows={3}
                    value={form.description} onChange={e=>set('description',e.target.value)}
                    placeholder="Optional: describe this group's purpose" />
                </FormField>
              </div>

            </div>
            <div className="form-footer">
              <button type="button" className="btn btn-secondary" onClick={()=>nav('/groups')}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving?'Saving…':mode==='create'?'Create Group':'Save Changes'}
              </button>
            </div>
          </div>
        </form>

        {/* Members Panel — edit only */}
        {mode==='edit' && (
          <div className="card">
            <div className="card-header">
              <span className="card-title">
                Members <span className="badge badge-blue" style={{ marginLeft:6 }}>{members.length}</span>
              </span>
            </div>

            <div style={{ padding:'10px 14px', borderBottom:'1px solid var(--border)', background:'var(--accent-dim)22' }}>
              <div style={{ display:'flex', gap:6 }}>
                <select className="form-control" value={addSel} onChange={e=>setAddSel(e.target.value)}>
                  <option value="">Select user…</option>
                  {allUsers.filter(u=>!members.some(m=>m.user_ID===u.ID))
                    .map(u=><option key={u.ID} value={u.ID}>{userName(u)} ({u.loginName})</option>)}
                </select>
                <button className="btn btn-primary btn-sm" onClick={doAdd} disabled={!addSel||adding}>
                  {adding?'…':'Add'}
                </button>
              </div>
            </div>

            <div style={{ padding:'0 14px' }}>
              {!members.length && <div className="empty-state" style={{ padding:24 }}>No members</div>}
              {members.map(m=>(
                <div key={m.user_ID} className="member-row">
                  <div>
                    <div className="text-sm">{userName(m.user)}</div>
                    <div className="text-mono text-faint">{m.user?.email||m.user_ID}</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={()=>doRemove(m.user_ID)}>Remove</button>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}