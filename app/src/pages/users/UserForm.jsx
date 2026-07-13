import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import * as api from '../../api/odata';
import FormField from '../../components/shared/FormField';

const TYPES = ['employee','partner','public','customer'];
const EMPTY = { lastName:'', firstName:'', email:'', loginName:'', userType:'employee',
                status:'Active', validFrom:'', validTo:'', company:'', country:'', city:'' };

function validate(d) {
  const e = {};
  if (!d.lastName?.trim())  e.lastName  = 'Required';
  if (!d.email?.trim())     e.email     = 'Required';
  if (!d.userType?.trim())  e.userType  = 'Required';
  if (!d.loginName?.trim()) e.loginName = 'Required';
  if (!d.status)            e.status    = 'Required';
  else if (!['Active','Inactive'].includes(d.status)) e.status = 'Must be Active or Inactive';
  return e;
}

// ✅ Defined OUTSIDE the component — stable reference, never remounts
function F({ k, label, required, type='text', disabled, hint, form, errors, onChange }) {
  return (
    <FormField label={label} required={required} error={errors[k]} hint={hint}>
      <input
        type={type}
        className={`form-control${errors[k] ? ' error' : ''}`}
        value={form[k]}
        onChange={e => onChange(k, e.target.value)}
        disabled={disabled}
      />
    </FormField>
  );
}

export default function UserForm({ mode }) {
  const nav = useNavigate();
  const { id } = useParams();
  const [form,        setForm]        = useState(EMPTY);
  const [errors,      setErrors]      = useState({});
  const [loading,     setLoading]     = useState(mode === 'edit');
  const [saving,      setSaving]      = useState(false);
  const [apiError,    setApiError]    = useState(null);
  const [memberships, setMemberships] = useState([]);
  const [allGroups,   setAllGroups]   = useState([]);
  const [assignSel,   setAssignSel]   = useState('');
  const [assigning,   setAssigning]   = useState(false);

  useEffect(() => {
    if (mode !== 'edit' || !id) { setLoading(false); return; }
    (async () => {
      try {
        const [user, mems, grps] = await Promise.all([
          api.getOne('Users', id),
          api.getList('GroupMembers', { '$filter': `user_ID eq '${id}'`, '$expand': 'group' }),
          api.getList('Groups', { '$top': '200', '$orderby': 'displayName asc' })
        ]);
        setForm({
          lastName:  user.lastName  || '', firstName: user.firstName || '',
          email:     user.email     || '', loginName: user.loginName || '',
          userType:  user.userType  || 'employee', status: user.status || 'Active',
          validFrom: user.validFrom ? user.validFrom.split('T')[0] : '',
          validTo:   user.validTo   ? user.validTo.split('T')[0]   : '',
          company:   user.company   || '', country: user.country || '', city: user.city || ''
        });
        setMemberships(mems);
        setAllGroups(grps);
      } catch(e) { setApiError(e.message); }
      finally    { setLoading(false); }
    })();
  }, [mode, id]);

  function set(k, v) {
    setForm(f => ({ ...f, [k]: v }));
    setErrors(e => ({ ...e, [k]: undefined }));
  }

  async function submit(e) {
    e.preventDefault();
    const errs = validate(form);
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSaving(true); setApiError(null);
    try {
      const body = { ...form };
      if (!body.validFrom) delete body.validFrom;
      if (!body.validTo)   delete body.validTo;
      if (mode === 'create') await api.create('Users', body);
      else                   await api.update('Users', id, body);
      nav('/users');
    } catch(e) { setApiError(e.message); }
    finally    { setSaving(false); }
  }

  async function doAssign() {
    if (!assignSel) return;
    setAssigning(true);
    try {
      await api.action('Users', id, 'assignToGroup', { groupID: assignSel });
      setMemberships(await api.getList('GroupMembers', { '$filter': `user_ID eq '${id}'`, '$expand': 'group' }));
      setAssignSel('');
    } catch(e) { setApiError(e.message); }
    finally    { setAssigning(false); }
  }

  async function doUnassign(groupID) {
    try {
      await api.action('Users', id, 'unassignFromGroup', { groupID });
      setMemberships(m => m.filter(x => x.group_ID !== groupID));
    } catch(e) { setApiError(e.message); }
  }

  if (loading) return <div className="empty-state">Loading…</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">{mode==='create' ? 'Create User' : 'Edit User'}</div>
          <div className="page-subtitle">{mode==='create' ? 'Required fields are marked *' : `ID: ${id}`}</div>
        </div>
      </div>

      {apiError && <div className="error-msg">{apiError}</div>}

      <div className={mode==='edit' ? 'two-col' : undefined}>

        <form onSubmit={submit}>
          <div className="card">
            <div className="card-body">

              <div className="form-section">
                <div className="form-section-title">Identity</div>
                <div className="form-grid-3">
                  <FormField label="User ID" hint={mode==='create' ? 'Auto-assigned by IAS' : undefined}>
                    <input className="form-control" disabled value={mode==='edit' ? id : ''} placeholder="Auto-assigned" />
                  </FormField>
                  <F k="lastName"  label="Last Name"  required form={form} errors={errors} onChange={set} />
                  <F k="firstName" label="First Name"          form={form} errors={errors} onChange={set} />
                </div>
              </div>

              <div className="form-section">
                <div className="form-section-title">Account</div>
                <div className="form-grid-3">
                  <F k="email"     label="Email"      required type="email" form={form} errors={errors} onChange={set} />
                  <F k="loginName" label="Login Name" required              form={form} errors={errors} onChange={set} />
                  <FormField label="User Type" required error={errors.userType}>
                    <select className={`form-control${errors.userType ? ' error' : ''}`}
                      value={form.userType} onChange={e => set('userType', e.target.value)}>
                      {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </FormField>
                </div>
                <div style={{ marginTop:14, maxWidth:200 }}>
                  <FormField label="Status" required error={errors.status}>
                    {mode==='create' ? (
                      <input className="form-control" disabled value="Active"
                        style={{ background:'var(--green-dim)', borderColor:'var(--green)', color:'var(--green)' }} />
                    ) : (
                      <select className={`form-control${errors.status ? ' error' : ''}`}
                        value={form.status} onChange={e => set('status', e.target.value)}>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    )}
                  </FormField>
                </div>
              </div>

              <div className="form-section">
                <div className="form-section-title">Validity</div>
                <div className="form-grid-2">
                  <F k="validFrom" label="Valid From" type="date" form={form} errors={errors} onChange={set} />
                  <F k="validTo"   label="Valid To"   type="date" form={form} errors={errors} onChange={set} />
                </div>
              </div>

              <div className="form-section" style={{ marginBottom:0 }}>
                <div className="form-section-title">Location & Organization</div>
                <div className="form-grid-3">
                  <F k="company" label="Company" form={form} errors={errors} onChange={set} />
                  <F k="country" label="Country" form={form} errors={errors} onChange={set} />
                  <F k="city"    label="City"    form={form} errors={errors} onChange={set} />
                </div>
              </div>

            </div>
            <div className="form-footer">
              <button type="button" className="btn btn-secondary" onClick={() => nav('/users')}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving…' : mode==='create' ? 'Create User' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>

        {mode==='edit' && (
          <div className="card">
            <div className="card-header"><span className="card-title">Group Memberships</span></div>

            <div style={{ padding:'10px 14px', borderBottom:'1px solid var(--border)', background:'var(--accent-dim)22' }}>
              <div style={{ display:'flex', gap:6 }}>
                <select className="form-control" value={assignSel} onChange={e => setAssignSel(e.target.value)}>
                  <option value="">Select group…</option>
                  {allGroups.filter(g => !memberships.some(m => m.group_ID === g.ID))
                    .map(g => <option key={g.ID} value={g.ID}>{g.displayName}</option>)}
                </select>
                <button className="btn btn-primary btn-sm" onClick={doAssign} disabled={!assignSel || assigning}>
                  {assigning ? '…' : 'Assign'}
                </button>
              </div>
            </div>

            <div style={{ padding:'0 14px' }}>
              {!memberships.length && <div className="empty-state" style={{ padding:24 }}>No memberships</div>}
              {memberships.map(m => (
                <div key={m.group_ID} className="member-row">
                  <div>
                    <div className="text-sm">{m.group?.displayName || m.group_ID}</div>
                    <div className="text-mono text-faint">{m.group?.name}</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => doUnassign(m.group_ID)}>Remove</button>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}