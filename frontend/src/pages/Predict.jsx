import React from 'react';
import { useState } from 'react';
import { Calculator, CheckCircle2 } from 'lucide-react';
import { predictionApi } from '../api/endpoints';
import DemandBadge from '../components/DemandBadge';
import { useToast } from '../context/ToastContext';

const initialForm = {
  crop_type: 'Wheat',
  region: 'North',
  season: 'Kharif',
  avg_price_prev_week: 75,
  rainfall: 120,
  temperature: 29,
  festival_indicator: 0,
  model_used: 'XGBoost',
};

const options = {
  crop_type: ['Wheat', 'Rice', 'Tomato', 'Onion', 'Potato', 'Maize'],
  region: ['North', 'South', 'East', 'West', 'Central'],
  season: ['Kharif', 'Rabi', 'Zaid'],
  model_used: ['LR', 'RF', 'XGBoost'],
};

export default function Predict() {
  const [form, setForm] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const { pushToast } = useToast();

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await predictionApi.predict({
        ...form,
        avg_price_prev_week: Number(form.avg_price_prev_week),
        rainfall: Number(form.rainfall),
        temperature: Number(form.temperature),
        festival_indicator: Number(form.festival_indicator),
      });
      setResult(response.prediction);
      pushToast('Demand prediction generated', 'success');
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold">Demand Prediction</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">Enter market and weather signals to classify expected demand.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <form onSubmit={submit} className="panel rounded-md p-5">
          <div className="grid gap-4 md:grid-cols-2">
            {['crop_type', 'region', 'season', 'model_used'].map((key) => (
              <label key={key} className="block">
                <span className="label">{key.split('_').join(' ')}</span>
                <select className="field mt-1" value={form[key]} onChange={(event) => update(key, event.target.value)}>
                  {options[key].map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label className="block">
              <span className="label">Avg price previous week INR/kg</span>
              <input className="field mt-1" type="number" min="10" max="200" step="0.1" value={form.avg_price_prev_week} onChange={(event) => update('avg_price_prev_week', event.target.value)} />
            </label>
            <label className="block">
              <span className="label">Rainfall mm</span>
              <input className="field mt-1" type="number" min="0" max="300" step="0.1" value={form.rainfall} onChange={(event) => update('rainfall', event.target.value)} />
            </label>
            <label className="block">
              <span className="label">Temperature Celsius</span>
              <input className="field mt-1" type="number" min="10" max="45" step="0.1" value={form.temperature} onChange={(event) => update('temperature', event.target.value)} />
            </label>
            <label className="block">
              <span className="label">Festival indicator</span>
              <select className="field mt-1" value={form.festival_indicator} onChange={(event) => update('festival_indicator', event.target.value)}>
                <option value={0}>No</option>
                <option value={1}>Yes</option>
              </select>
            </label>
          </div>
          <button className="btn-primary mt-6 w-full md:w-auto" disabled={loading}>
            <Calculator className="h-4 w-4" />
            {loading ? 'Predicting...' : 'Predict Demand'}
          </button>
        </form>

        <aside className="panel rounded-md p-5">
          <h2 className="text-xl font-bold">Prediction Result</h2>
          {result ? (
            <div className="mt-6">
              <div className="flex items-center justify-between gap-4">
                <DemandBadge label={result.predicted_label} />
                <CheckCircle2 className="h-6 w-6 text-leaf" />
              </div>
              <p className="mt-6 font-mono text-6xl font-extrabold text-forest dark:text-white">{Math.round(result.confidence * 100)}%</p>
              <p className="mt-2 text-sm font-semibold text-slate-600 dark:text-slate-300">confidence with {result.model_used}</p>
              <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-md bg-forest/5 p-3 dark:bg-white/10">
                  <dt className="text-slate-500 dark:text-slate-300">Crop</dt>
                  <dd className="font-bold">{result.crop_type}</dd>
                </div>
                <div className="rounded-md bg-forest/5 p-3 dark:bg-white/10">
                  <dt className="text-slate-500 dark:text-slate-300">Region</dt>
                  <dd className="font-bold">{result.region}</dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="mt-6 rounded-md bg-forest/5 p-6 text-sm text-slate-600 dark:bg-white/10 dark:text-slate-300">
              Your demand class and confidence score will appear here.
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
