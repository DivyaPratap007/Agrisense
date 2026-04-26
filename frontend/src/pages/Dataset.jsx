import React from 'react';
import { useEffect, useState } from 'react';
import { RefreshCcw } from 'lucide-react';
import { datasetApi } from '../api/endpoints';
import LoadingSkeleton from '../components/LoadingSkeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Dataset() {
  const [dataset, setDataset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retraining, setRetraining] = useState(false);
  const { user } = useAuth();
  const { pushToast } = useToast();

  const load = async () => {
    setLoading(true);
    try {
      const response = await datasetApi.sample(25);
      setDataset(response);
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const retrain = async () => {
    setRetraining(true);
    try {
      const response = await datasetApi.retrain();
      pushToast(response.message, 'success');
      await load();
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setRetraining(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-3xl font-extrabold">Dataset Explorer</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">Synthetic agricultural demand records and summary statistics.</p>
        </div>
        {user?.role === 'admin' && (
          <button className="btn-primary" disabled={retraining} onClick={retrain}>
            <RefreshCcw className="h-4 w-4" />
            {retraining ? 'Retraining...' : 'Retrain Models'}
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="panel rounded-md p-5">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">Rows</p>
              <p className="mt-2 font-mono text-3xl font-bold">{dataset.stats.rows}</p>
            </div>
            <div className="panel rounded-md p-5">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">Columns</p>
              <p className="mt-2 font-mono text-3xl font-bold">{dataset.stats.columns}</p>
            </div>
            <div className="panel rounded-md p-5">
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">Sample</p>
              <p className="mt-2 font-mono text-3xl font-bold">{dataset.items.length}</p>
            </div>
          </div>

          <section className="panel mt-6 overflow-hidden rounded-md">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-forest text-white">
                  <tr>
                    {Object.keys(dataset.items[0] || {}).map((key) => (
                      <th key={key} className="px-4 py-3 font-bold">{key}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 dark:divide-white/10">
                  {dataset.items.map((row, index) => (
                    <tr key={index}>
                      {Object.values(row).map((value, cellIndex) => (
                        <td key={cellIndex} className="px-4 py-3 font-mono text-xs">{String(value)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
