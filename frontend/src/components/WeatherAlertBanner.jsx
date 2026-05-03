import React, { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, X } from 'lucide-react';
import { weatherApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function WeatherAlertBanner() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [alerts, setAlerts] = useState([]);
  const hidden = ['/login', '/register'].includes(location.pathname);

  const poll = useCallback(async () => {
    if (!user || hidden) return;
    try {
      const response = await weatherApi.alerts();
      setAlerts(response);
      response.slice(0, 3).forEach((alert) => pushToast(alert.message, alert.severity === 'danger' ? 'error' : 'info', 8000));
    } catch {
      setAlerts([]);
    }
  }, [hidden, pushToast, user]);

  useEffect(() => {
    poll();
    const timer = window.setInterval(poll, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [poll]);

  if (!user || hidden || !alerts.length) return null;

  return (
    <div className="sticky top-16 z-30 border-b border-amber/30 bg-amber/15 px-4 py-3 backdrop-blur dark:bg-amber/20">
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <AlertTriangle className="h-5 w-5 text-amber" />
        <button className="flex-1 text-left text-sm font-extrabold text-slate-800 dark:text-white" onClick={() => navigate('/weather')}>
          {alerts.length} weather alert{alerts.length === 1 ? '' : 's'} for your crops
        </button>
        <button aria-label="Dismiss weather alerts" onClick={() => setAlerts([])}>
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
