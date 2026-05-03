import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import LoadingSkeleton from './LoadingSkeleton';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ role }) {
  const { loading, isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <LoadingSkeleton rows={5} />
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (role && user?.role !== role) {
    return <Navigate to="/marketplace" replace />;
  }

  return <Outlet />;
}
