import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Gauge, LineChart as LineChartIcon, Target } from 'lucide-react';
import { analyticsApi } from '../api/endpoints';
import ChartPanel from '../components/ChartPanel';
import LoadingSkeleton from '../components/LoadingSkeleton';
import MetricCard from '../components/MetricCard';
import WeatherWidget from '../components/WeatherWidget';
import { useToast } from '../context/ToastContext';

const demandColors = { Low: '#dc2626', Medium: '#d97706', High: '#16a34a' };
const modelColors = { LR: '#1a4731', RF: '#d97706', XGBoost: '#2f855a' };

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { pushToast } = useToast();

  useEffect(() => {
    async function load() {
      try {
        const [metrics, confusion, errors, importance, distribution] = await Promise.all([
          analyticsApi.modelMetrics(),
          analyticsApi.confusionMatrix(),
          analyticsApi.errorOverTime(),
          analyticsApi.featureImportance(),
          analyticsApi.demandDistribution(),
        ]);
        setData({ metrics, confusion: confusion.items, errors: errors.items, importance: importance.items, distribution: distribution.items });
      } catch (error) {
        pushToast(error.message, 'error');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [pushToast]);

  const topModel = useMemo(() => {
    if (!data?.metrics?.length) return null;
    return [...data.metrics].sort((a, b) => b.accuracy - a.accuracy)[0];
  }, [data]);

  const importanceRows = data?.importance?.XGBoost?.slice(0, 8) || [];
  const matrix = data?.confusion?.XGBoost || [];

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-8">
        <LoadingSkeleton rows={6} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold">Analytics Dashboard</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">Model performance and demand distribution intelligence.</p>
      </div>

      <WeatherWidget />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Best Model" value={topModel?.model_name || '-'} helper="Highest paper accuracy" icon={Target} />
        <MetricCard label="Accuracy" value={topModel ? `${(topModel.accuracy * 100).toFixed(1)}%` : '-'} helper="XGBoost target metric" icon={Gauge} />
        <MetricCard label="F1 Score" value={topModel ? topModel.f1_score.toFixed(3) : '-'} helper="Weighted classification score" icon={Activity} />
        <MetricCard label="AUC ROC" value={topModel ? topModel.auc_roc.toFixed(3) : '-'} helper="Multiclass OVR score" icon={LineChartIcon} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <ChartPanel title="Metrics Comparison">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.metrics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="model_name" />
              <YAxis domain={[0, 1]} />
              <Tooltip />
              <Legend />
              <Bar dataKey="accuracy" fill="#1a4731" />
              <Bar dataKey="f1_score" fill="#d97706" />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel title="Error Over Time">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.errors}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis />
              <Tooltip />
              <Legend />
              {Object.entries(modelColors).map(([model, color]) => (
                <Line key={model} type="monotone" dataKey={model} stroke={color} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartPanel>

        <section className="panel rounded-md p-5">
          <h2 className="text-lg font-bold">XGBoost Confusion Matrix</h2>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {matrix.flatMap((row, rowIndex) =>
              row.map((value, colIndex) => (
                <div
                  key={`${rowIndex}-${colIndex}`}
                  className="grid aspect-[1.5] place-items-center rounded-md bg-forest text-center font-mono font-bold text-white"
                  style={{ opacity: Math.max(0.35, value / Math.max(...matrix.flat())) }}
                >
                  {value}
                </div>
              )),
            )}
          </div>
        </section>

        <ChartPanel title="Demand Distribution">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data.distribution} dataKey="count" nameKey="demand_class" innerRadius={60} outerRadius={100} label>
                {data.distribution.map((entry) => (
                  <Cell key={entry.demand_class} fill={demandColors[entry.demand_class]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel title="XGBoost Feature Importance">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={importanceRows} layout="vertical" margin={{ left: 70 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis dataKey="feature" type="category" tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="importance" fill="#d97706" />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>
      </div>
    </main>
  );
}
