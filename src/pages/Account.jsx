import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { ROLES } from '../data/sampleData';
import { Modal, useTitle } from '../components/common';
import { Options, useForm, ValidatedForm } from '../components/form';
import { isEmail } from '../utils';

function AuthLayout({ children }) {
  const { state } = useLocation();
  useEffect(() => {
    document.body.classList.add('auth-body');
    return () => document.body.classList.remove('auth-body');
  }, []);
  return (
    <div className="auth-wrap">
      <div className="auth-brand">
        <div className="brand-mark lg"><i className="bi bi-scissors" /></div>
        <h1>StitchFlow <span>Pro</span></h1>
        <p>A web-based platform for tailoring orders, measurements, fittings and payments.</p>
        <ul className="auth-points">
          <li><i className="bi bi-rulers" /> Versioned customer measurements</li>
          <li><i className="bi bi-scissors" /> Cutting &amp; stitching tracking</li>
          <li><i className="bi bi-wrench-adjustable" /> FitFix alteration management</li>
          <li><i className="bi bi-receipt" /> Payments &amp; printable invoices</li>
        </ul>
      </div>
      <div className="auth-panel">
        <div className="auth-card">
          {state?.success && <div className="alert alert-success"><i className="bi bi-check-circle me-2" />{state.success}</div>}
          {children}
        </div>
      </div>
    </div>
  );
}

export function Login() {
  useTitle('Sign in');
  const { setUser, api } = useStore();
  const navigate = useNavigate();
  const { values, bind } = useForm({ Email: '', Password: '', Role: 'Admin' });
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [sent, setSent] = useState(false);
  const closeForgot = () => { setForgot(false); setSent(false); setForgotEmail(''); };

  const signIn = async (setErrors) => {
    try {
      const res = await api.login({ email: values.Email, password: values.Password, role: values.Role });
      setUser({ name: res.user.name, role: res.user.role });
      return navigate('/');
    } catch (err) {
      return setErrors([err.message]);
    }
  };

  return (
    <AuthLayout>
      <h2 className="mb-1">Welcome back</h2>
      <p className="text-muted mb-4">Sign in to manage your tailoring shop.</p>
      <ValidatedForm summary="ModelOnly" onValid={signIn}>
        <div className="mb-3"><label className="form-label">Email</label>
          <input {...bind('Email')} type="email" className="form-control" placeholder="you@stitchflow.pk" required />
          <div className="invalid-feedback">Enter a valid email address.</div></div>
        <div className="mb-3"><label className="form-label">Password</label>
          <input {...bind('Password')} type="password" className="form-control" required />
          <div className="invalid-feedback">Password is required.</div></div>
        <div className="mb-3"><label className="form-label">Sign in as</label>
          <select {...bind('Role')} className="form-select"><Options items={ROLES} /></select></div>
        <div className="d-flex justify-content-between mb-3">
          <div className="form-check"><input className="form-check-input" type="checkbox" id="remember" /><label className="form-check-label small" htmlFor="remember">Remember me</label></div>
          <a href="#" className="small" onClick={(e) => { e.preventDefault(); setForgot(true); }}>Forgot password?</a>
        </div>
        <button className="btn btn-navy w-100 py-2" type="submit"><i className="bi bi-box-arrow-in-right me-1" />Sign in</button>
      </ValidatedForm>
      <p className="text-center small mt-3 mb-3">No account? <Link to="/Account/Register">Register</Link></p>
      <div className="demo-box">
        <strong>Demo accounts</strong><br />
        Admin: admin@stitchflow.pk / Admin@123<br />
        Manager: manager@stitchflow.pk / Manager@123<br />
        Tailor: tailor@stitchflow.pk / Tailor@123<br />
        Receptionist: reception@stitchflow.pk / Desk@123
      </div>
      <Modal show={forgot} onClose={closeForgot}>
        <div className="modal-header border-0"><h5 className="modal-title">Reset password</h5><button type="button" className="btn-close" onClick={closeForgot} /></div>
        <div className="modal-body">
          <p className="text-muted small">Enter your email and we will send reset instructions. (UI only - email sending is not implemented yet.)</p>
          <input type="email" className="form-control" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="you@stitchflow.pk" />
          {sent && <div className="alert alert-success mt-3">If the account exists, a reset link has been sent.</div>}
        </div>
        <div className="modal-footer border-0"><button className="btn btn-navy" type="button" onClick={() => forgotEmail.includes('@') && setSent(true)}>Send link</button></div>
      </Modal>
    </AuthLayout>
  );
}

export function Register() {
  useTitle('Register');
  const { api, refresh } = useStore();
  const navigate = useNavigate();
  const { values, bind } = useForm({ FullName: '', Email: '', Password: '', ConfirmPassword: '', Role: 'Receptionist' });

  const register = async (setErrors) => {
    const errors = [];
    if (!isEmail(values.Email)) errors.push('The Email field is not a valid e-mail address.');
    if (values.Password !== values.ConfirmPassword) errors.push('Passwords do not match.');
    if (errors.length) return setErrors(errors);
    try {
      await api.register({ fullName: values.FullName, email: values.Email, password: values.Password, confirmPassword: values.ConfirmPassword, role: values.Role });
      await refresh();
      return navigate('/Account/Login', { state: { success: 'Account created and saved on backend. You can sign in now.' } });
    } catch (err) {
      return setErrors([err.message]);
    }
  };

  return (
    <AuthLayout>
      <h2 className="mb-1">Create account</h2>
      <p className="text-muted mb-4">Register a staff account for StitchFlow Pro.</p>
      <ValidatedForm onValid={register}>
        <div className="mb-3"><label className="form-label">Full name</label><input {...bind('FullName')} className="form-control" required /><div className="invalid-feedback">Name is required.</div></div>
        <div className="mb-3"><label className="form-label">Email</label><input {...bind('Email')} type="email" className="form-control" required /><div className="invalid-feedback">Enter a valid email.</div></div>
        <div className="row">
          <div className="col-md-6 mb-3"><label className="form-label">Password</label><input {...bind('Password')} type="password" className="form-control" minLength="6" required /><div className="invalid-feedback">Minimum 6 characters.</div></div>
          <div className="col-md-6 mb-3"><label className="form-label">Confirm</label><input {...bind('ConfirmPassword')} type="password" className="form-control" required /><div className="invalid-feedback">Confirm your password.</div></div>
        </div>
        <div className="mb-3"><label className="form-label">Role</label>
          <select {...bind('Role')} className="form-select"><Options items={ROLES} /></select></div>
        <button className="btn btn-navy w-100 py-2" type="submit">Create account</button>
      </ValidatedForm>
      <p className="text-center small mt-3 mb-0">Already registered? <Link to="/Account/Login">Sign in</Link></p>
    </AuthLayout>
  );
}
