export default function ConfirmDialog({ title, name, onConfirm, onCancel, loading }) {
  return (
    <div className="modal-overlay">
      <div className="modal">
        <div style={{ display:'flex', gap:14, alignItems:'flex-start', marginBottom:16 }}>
          <div style={{
            width:36, height:36, borderRadius:'50%',
            background:'var(--red-dim)', border:'2px solid #5C1A1A',
            display:'flex', alignItems:'center', justifyContent:'center',
            fontSize:18, flexShrink:0
          }}>⚠</div>
          <div>
            <div className="modal-title">Delete {title}</div>
            <div style={{ fontSize:13, color:'var(--text-muted)' }}>
              Are you sure you want to delete{' '}
              <strong style={{ color:'var(--text)' }}>{name}</strong>?
            </div>
          </div>
        </div>
        <div className="modal-warn">
          This will permanently delete the {title.toLowerCase()} from{' '}
          <strong style={{ color:'var(--red)' }}>IAS</strong> and cannot be undone.
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onCancel} disabled={loading}>Cancel</button>
          <button className="btn btn-danger"    onClick={onConfirm} disabled={loading}>
            {loading ? 'Deleting…' : `Delete ${title}`}
          </button>
        </div>
      </div>
    </div>
  );
}