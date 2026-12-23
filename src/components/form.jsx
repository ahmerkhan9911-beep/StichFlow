import { useState } from 'react';

export function useForm(initial) {
  const [values, setValues] = useState(initial);
  const bind = (name) => ({
    id: name, name,
    value: values[name] ?? '',
    onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });
  return { values, bind };
}

// Form with Bootstrap validation styling. onValid(setErrors) runs only when the browser checks pass.
export function ValidatedForm({ onValid, summary = 'All', children }) {
  const [validated, setValidated] = useState(false);
  const [errors, setErrors] = useState([]);
  const submit = (e) => {
    e.preventDefault();
    setValidated(true);
    if (e.currentTarget.checkValidity()) { setErrors([]); onValid(setErrors); }
  };
  return (
    <form className={`needs-validation${validated ? ' was-validated' : ''}`} noValidate onSubmit={submit}>
      {/* Matches the ASP.NET validation summary: "All" shows an empty box, "ModelOnly" only appears with errors */}
      {(errors.length > 0 || summary === 'All') && (
        <div className="alert alert-danger">
          <ul>{errors.length ? errors.map((m) => <li key={m}>{m}</li>) : <li style={{ display: 'none' }} />}</ul>
        </div>
      )}
      {children}
    </form>
  );
}

export const Options = ({ items }) => items.map((x) => <option key={x} value={x}>{x}</option>);
