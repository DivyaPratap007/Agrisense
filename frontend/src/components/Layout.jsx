import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, CloudSun, Database, HeartPulse, History, Leaf, LogOut, MapPinned, Menu, Moon, ShoppingCart, Store, Sun, Tractor, Wand2, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import WeatherAlertBanner from './WeatherAlertBanner';

const links = [
  { to: '/marketplace', label: 'Marketplace', icon: Store, public: true },
  { to: '/health', label: 'Crop Health', icon: HeartPulse },
  { to: '/markets', label: 'Market Finder', icon: MapPinned },
  { to: '/weather', label: 'Weather', icon: CloudSun },
  { to: '/predict', label: 'Predict', icon: Wand2 },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
  { to: '/history', label: 'History', icon: History },
  { to: '/dataset', label: 'Dataset', icon: Database },
];

function NavItems({ user, onClick }) {
  const visibleLinks = links.filter((link) => link.public || user);
  if (user?.role === 'farmer') {
    visibleLinks.push({ to: '/farmer/dashboard', label: 'Farmer', icon: Tractor });
  }
  return visibleLinks.map(({ to, label, icon: Icon }) => (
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
  const { count } = useCart();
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
            Farm2Market
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavItems user={user} />
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link className="btn-secondary relative h-10 px-3" to="/marketplace/cart" aria-label="Cart">
              <ShoppingCart className="h-4 w-4" />
              {count ? <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-amber px-1 text-xs text-white">{count}</span> : null}
            </Link>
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
            <div className="flex flex-col gap-2"><NavItems user={user} onClick={() => setOpen(false)} /></div>
            <div className="mt-4 flex gap-2">
              <Link className="btn-secondary flex-1" to="/marketplace/cart" onClick={() => setOpen(false)}>
                <ShoppingCart className="h-4 w-4" />
                Cart {count ? `(${count})` : ''}
              </Link>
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
      <WeatherAlertBanner />
      <Outlet />
    </div>
  );
}
