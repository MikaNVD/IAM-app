export default function FormField({ label, required, error, children, hint }) {
  return (
    <div className="form-group">
      <label className="form-label">
        {label}{required && <span className="required-mark">*</span>}
      </label>
      {children}
      {hint  && <span style={{ fontSize:10, color:'var(--text-faint)', fontFamily:'var(--font-mono)' }}>{hint}</span>}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}