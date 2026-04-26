import React from 'react';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { predictionApi } from '../api/endpoints';
import DemandBadge from '../components/DemandBadge';
import LoadingSkeleton from '../components/LoadingSkeleton';
import { useToast } from '../context/ToastContext';

const initialFilters = { crop_type: '', region: '', model_used: '', predicted_class: '' };

export default function History() {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState(null);
  const [loading, setLoading] = useState(true);
  const { pushToast } = useToast();

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const response = await predictionApi.history({ ...filters, page, page_size: 10 });
        setHistory(response);
      } catch (error) {
        pushToast(error.message, 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [filters, page, pushToast]);

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold">Prediction History</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">Filter and review previous demand forecasts.</p>
      </div>

      <section className="panel rounded-md p-5">
        <div className="grid gap-3 md:grid-cols-5">
          <select className="field" value={filters.crop_type} onChange={(event) => updateFilter('crop_type', event.target.value)}>
            <option value="">All crops</option>
            {['Wheat', 'Rice', 'Tomato', 'Onion', 'Potato', 'Maize'].map((item) => <option key={item}>{item}</option>)}
          </select>
          <select className="field" value={filters.region} onChange={(event) => updateFilter('region', event.target.value)}>
            <option value="">All regions</option>
            {['North', 'South', 'East', 'West', 'Central'].map((item) => <option key={item}>{item}</option>)}
          </select>
          <select className="field" value={filters.model_used} onChange={(event) => updateFilter('model_used', event.target.value)}>
            <option value="">All models</option>
            {['LR', 'RF', 'XGBoost'].map((item) => <option key={item}>{item}</option>)}
          </select>
          <select className="field" value={filters.predicted_class} onChange={(event) => updateFilter('predicted_class', event.target.value)}>
            <option value="">All demand</option>
            <option value="0">Low</option>
            <option value="1">Medium</option>
            <option value="2">High</option>
          </select>
          <button className="btn-secondary" onClick={() => setFilters(initialFilters)}>
            <Search className="h-4 w-4" />
            Reset
          </button>
        </div>
      </section>

      <section className="panel mt-6 overflow-hidden rounded-md">
        {loading ? (
          <div className="p-5"><LoadingSkeleton rows={4} /></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-forest text-white">
                  <tr>
                    {['Date', 'Crop', 'Region', 'Season', 'Model', 'Demand', 'Confidence', 'Price'].map((head) => (
                      <th key={head} className="px-4 py-3 font-bold">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 dark:divide-white/10">
                  {history?.items?.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3 font-mono">{new Date(item.created_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3 font-bold">{item.crop_type}</td>
                      <td className="px-4 py-3">{item.region}</td>
                      <td className="px-4 py-3">{item.season}</td>
                      <td className="px-4 py-3 font-mono">{item.model_used}</td>
                      <td className="px-4 py-3"><DemandBadge label={item.predicted_label} /></td>
                      <td className="px-4 py-3 font-mono">{Math.round(item.confidence * 100)}%</td>
                      <td className="px-4 py-3 font-mono">{item.avg_price_prev_week}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-black/10 p-4 dark:border-white/10">
              <p className="text-sm text-slate-600 dark:text-slate-300">Page {history?.page || 1} of {history?.pages || 0}</p>
              <div className="flex gap-2">
                <button className="btn-secondary h-9 px-3" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button className="btn-secondary h-9 px-3" disabled={!history?.pages || page >= history.pages} onClick={() => setPage((value) => value + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
