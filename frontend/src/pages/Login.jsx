import React from 'react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      await login(form);
      pushToast('Welcome back to AgriSense', 'success');
      navigate(location.state?.from?.pathname || '/predict');
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl place-items-center px-4 py-10">
      <form onSubmit={handleSubmit} className="panel w-full max-w-md rounded-md p-6">
        <h1 className="text-3xl font-extrabold">Login</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Use your AgriSense account to continue.</p>
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="label">Email</span>
            <input className="field mt-1" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">Password</span>
            <input className="field mt-1" type="password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
        </div>
        <button className="btn-primary mt-6 w-full" disabled={loading}>
          <LogIn className="h-4 w-4" />
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
        <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-300">
          New here? <Link className="font-bold text-forest dark:text-amber" to="/register">Create an account</Link>
        </p>
      </form>
    </main>
  );
}
