import React from 'react';

export default function LoadingSkeleton({ rows = 3 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-md bg-slate-200/70 dark:bg-white/10" />
      ))}
    </div>
  );
}
