import React from 'react';

export default function MetricCard({ label, value, helper, icon: Icon }) {
  return (
    <div className="panel rounded-md p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">{label}</p>
          <p className="mt-2 font-mono text-3xl font-bold text-forest dark:text-white">{value}</p>
        </div>
        {Icon && (
          <span className="rounded-md bg-amber/10 p-2 text-amber">
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>
      {helper && <p className="mt-3 text-sm text-slate-500 dark:text-slate-300">{helper}</p>}
    </div>
  );
}
