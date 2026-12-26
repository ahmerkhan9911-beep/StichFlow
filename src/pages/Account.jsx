import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { ErrorAlert, Loading, useTitle } from '../components/common';
import { useForm, ValidatedForm } from '../components/form';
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
        <p>Online tailoring platform powered by React, Express, JSON &amp; 8086 Assembly.</p>
        <ul className="auth-points">
          <li><i className="bi bi-rulers" /> Customer measurements (inches / cm) &amp; version history</li>
          <li><i className="bi bi-scissors" /> Admin approval, tailor assignment &amp; cutting/stitching tracking</li>
          <li><i className="bi bi-cpu" /> Real 8086 Assembly backend calculations (FASM + CPU emulator)</li>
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
  const { api, loginSuccess } = useStore();
  const navigate = useNavigate();
  const { values, bind } = useForm({ Email: '', Password: '' });

  const signIn = async (setErrors) => {
    try {
      const res = await api.login({ email: values.Email, password: values.Password });
      loginSuccess(res.token, res.user);
      return navigate('/');
    } catch (err) {
      return setErrors([err.message]);
    }
  };

  return (
    <AuthLayout>
      <h2 className="mb-1">Welcome back</h2>
      <p className="text-muted mb-4">Sign in as Admin, Tailor, or Customer.</p>
      <ValidatedForm summary="ModelOnly" onValid={signIn}>
        <div className="mb-3"><label className="form-label">Email</label>
          <input {...bind('Email')} type="email" className="form-control" placeholder="you@stitchflow.pk" required />
          <div className="invalid-feedback">Enter a valid email address.</div></div>
        <div className="mb-3"><label className="form-label">Password</label>
          <input {...bind('Password')} type="password" className="form-control" required />
          <div className="invalid-feedback">Password is required.</div></div>
        <button className="btn btn-navy w-100 py-2" type="submit"><i className="bi bi-box-arrow-in-right me-1" />Sign in</button>
      </ValidatedForm>
      <p className="text-center small mt-3 mb-3">New customer? <Link to="/Account/Register">Create an account</Link></p>
      <div className="demo-box">
        <strong>Demo accounts (3 roles)</strong><br />
        Admin: <code>admin@stitchflow.pk</code> / <code>Admin@123</code><br />
        Tailor: <code>rashid@stitchflow.pk</code> / <code>Tailor@123</code><br />
        Customer: <code>ali.raza@example.com</code> / <code>Customer@123</code>
      </div>
    </AuthLayout>
  );
}

export function Register() {
  useTitle('Create Account');
  const { api, loginSuccess } = useStore();
  const navigate = useNavigate();
  const { values, bind } = useForm({ FullName: '', Email: '', Phone: '', Address: '', Password: '', ConfirmPassword: '' });

  const register = async (setErrors) => {
    const errors = [];
    if (!isEmail(values.Email)) errors.push('The Email field is not a valid e-mail address.');
    if (values.Password !== values.ConfirmPassword) errors.push('Passwords do not match.');
    if (errors.length) return setErrors(errors);
    try {
      const res = await api.register({
        fullName: values.FullName,
        email: values.Email,
        phone: values.Phone,
        address: values.Address,
        password: values.Password,
        confirmPassword: values.ConfirmPassword,
      });
      loginSuccess(res.token, res.user);
      return navigate('/', { state: { success: 'Welcome to StitchFlow Pro! Your account has been created.' } });
    } catch (err) {
      return setErrors([err.message]);
    }
  };

  return (
    <AuthLayout>
      <h2 className="mb-1">Customer Sign Up</h2>
      <p className="text-muted mb-4">Create your account to browse designs and place custom orders.</p>
      <ValidatedForm summary="ModelOnly" onValid={register}>
        <div className="mb-3"><label className="form-label">Full name *</label><input {...bind('FullName')} className="form-control" required /><div className="invalid-feedback">Name is required.</div></div>
        <div className="mb-3"><label className="form-label">Email *</label><input {...bind('Email')} type="email" className="form-control" required /><div className="invalid-feedback">Enter a valid email.</div></div>
        <div className="row">
          <div className="col-md-6 mb-3"><label className="form-label">Phone</label><input {...bind('Phone')} className="form-control" placeholder="0300-1234567" /></div>
          <div className="col-md-6 mb-3"><label className="form-label">Address</label><input {...bind('Address')} className="form-control" placeholder="City / Area" /></div>
        </div>
        <div className="row">
          <div className="col-md-6 mb-3"><label className="form-label">Password *</label><input {...bind('Password')} type="password" className="form-control" minLength="6" required /><div className="invalid-feedback">Minimum 6 characters.</div></div>
          <div className="col-md-6 mb-3"><label className="form-label">Confirm *</label><input {...bind('ConfirmPassword')} type="password" className="form-control" required /><div className="invalid-feedback">Confirm your password.</div></div>
        </div>
        <button className="btn btn-navy w-100 py-2" type="submit">Create Customer Account</button>
      </ValidatedForm>
      <p className="text-center small mt-3 mb-0">Already registered? <Link to="/Account/Login">Sign in</Link></p>
    </AuthLayout>
  );
}

export function Profile() {
  useTitle('Profile');
  const { api, user, restoreSession } = useStore();
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState({ fullName: '', phone: '', address: '', currentPassword: '', newPassword: '' });

  useEffect(() => {
    api.me()
      .then((d) => {
        setForm((f) => ({
          ...f,
          fullName: d.user.fullName || '',
          phone: d.user.phone || d.profile?.phone || '',
          address: d.profile?.address || '',
        }));
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [api]);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setMsg('');
    try {
      await api.updateProfile(form);
      await restoreSession();
      setForm((f) => ({ ...f, currentPassword: '', newPassword: '' }));
      setMsg('Profile updated successfully.');
    } catch (ex) {
      setErr(ex.message);
    }
  };

  if (loading) return <Loading />;

  return (
    <>
      <div className="page-head">
        <div><h2>My Profile</h2><p className="text-muted mb-0">Manage your account details ({user?.role})</p></div>
      </div>
      <div className="card" style={{ maxWidth: 680 }}><div className="card-body">
        <ErrorAlert error={err} />
        {msg && <div className="alert alert-success"><i className="bi bi-check-circle me-2" />{msg}</div>}
        <form onSubmit={submit}>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Full Name</label><input className="form-control" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></div>
            <div className="col-md-6"><label className="form-label">Email</label><input className="form-control bg-light" value={user?.email || ''} disabled /></div>
            <div className="col-md-6"><label className="form-label">Phone</label><input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div className="col-md-6"><label className="form-label">Role</label><input className="form-control bg-light" value={user?.role || ''} disabled /></div>
            {user?.role === 'Customer' && (
              <div className="col-12"><label className="form-label">Address</label><input className="form-control" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
            )}
          </div>
          <h5 className="form-section">Change Password (Optional)</h5>
          <div className="row g-3">
            <div className="col-md-6"><label className="form-label">Current Password</label><input type="password" className="form-control" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} /></div>
            <div className="col-md-6"><label className="form-label">New Password</label><input type="password" className="form-control" minLength="6" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} /></div>
          </div>
          <div className="mt-4"><button className="btn btn-navy" type="submit"><i className="bi bi-save me-1" />Save Profile</button></div>
        </form>
      </div></div>
    </>
  );
}
