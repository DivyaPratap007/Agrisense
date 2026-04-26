import React from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'user' });
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.password.length < 8) {
      pushToast('Password must be at least 8 characters', 'error');
      return;
    }
    setLoading(true);
    try {
      await register(form);
      pushToast('Account created', 'success');
      navigate('/predict');
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl place-items-center px-4 py-10">
      <form onSubmit={handleSubmit} className="panel w-full max-w-md rounded-md p-6">
        <h1 className="text-3xl font-extrabold">Register</h1>
        <div className="mt-6 space-y-4">
          <label className="block">
            <span className="label">Name</span>
            <input className="field mt-1" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">Email</span>
            <input className="field mt-1" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">Password</span>
            <input className="field mt-1" type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">Role</span>
            <select className="field mt-1" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="user">Farmer / Stakeholder</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        </div>
        <button className="btn-primary mt-6 w-full" disabled={loading}>
          <UserPlus className="h-4 w-4" />
          {loading ? 'Creating...' : 'Create Account'}
        </button>
        <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-300">
          Already registered? <Link className="font-bold text-forest dark:text-amber" to="/login">Sign in</Link>
        </p>
      </form>
    </main>
  );
}
