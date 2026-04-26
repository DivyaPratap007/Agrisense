import React from 'react';

export default function ChartPanel({ title, children }) {
  return (
    <section className="panel rounded-md p-5">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
      <div className="mt-5 h-72">{children}</div>
    </section>
  );
}
