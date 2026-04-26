import React from 'react';

const styles = {
  Low: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-200',
  Medium: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-100',
  High: 'bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-100',
};

export default function DemandBadge({ label }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${styles[label] || styles.Medium}`}>
      {label}
    </span>
  );
}
