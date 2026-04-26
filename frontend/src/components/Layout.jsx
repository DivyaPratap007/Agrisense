import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, Database, History, Leaf, LogOut, Menu, Moon, Sun, Wand2, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';

const links = [
  { to: '/predict', label: 'Predict', icon: Wand2 },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/history', label: 'History', icon: History },
  { to: '/dataset', label: 'Dataset', icon: Database },
];

function NavItems({ onClick }) {
  return links.map(({ to, label, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-bold transition ${
          isActive ? 'bg-forest text-white' : 'text-slate-700 hover:bg-forest/10 dark:text-slate-200 dark:hover:bg-white/10'
        }`
      }
    >
      <Icon className="h-4 w-4" />
      {label}
    </NavLink>
  ));
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { darkMode, setDarkMode } = useTheme();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    pushToast('Signed out successfully', 'success');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#f6f8f4] text-slate-900 dark:bg-[#101813] dark:text-white">
      <header className="sticky top-0 z-40 border-b border-black/10 bg-white/90 backdrop-blur dark:border-white/10 dark:bg-[#101813]/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2 font-extrabold text-forest dark:text-white">
            <span className="grid h-9 w-9 place-items-center rounded-md bg-forest text-white">
              <Leaf className="h-5 w-5" />
            </span>
            AgriSense
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {user && <NavItems />}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <button
              className="btn-secondary h-10 px-3"
              aria-label="Toggle dark mode"
              onClick={() => setDarkMode((value) => !value)}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <>
                <span className="max-w-36 truncate text-sm font-bold text-slate-600 dark:text-slate-200">{user.name}</span>
                <button className="btn-secondary h-10 px-3" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link className="btn-secondary h-10" to="/login">
                  Login
                </Link>
                <Link className="btn-primary h-10" to="/register">
                  Register
                </Link>
              </>
            )}
          </div>

          <button className="md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu className="h-6 w-6" />
          </button>
        </div>
        {open && (
          <div className="border-t border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#101813] md:hidden">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-bold">Menu</span>
              <button aria-label="Close menu" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col gap-2">{user && <NavItems onClick={() => setOpen(false)} />}</div>
            <div className="mt-4 flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => setDarkMode((value) => !value)}>
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              {user ? (
                <button className="btn-primary flex-1" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              ) : (
                <Link className="btn-primary flex-1" to="/login" onClick={() => setOpen(false)}>
                  Login
                </Link>
              )}
            </div>
          </div>
        )}
      </header>
      <Outlet />
    </div>
  );
}
