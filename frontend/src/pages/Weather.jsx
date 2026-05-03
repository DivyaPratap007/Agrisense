import React, { useEffect, useMemo, useState } from 'react';
import { Bot, CloudSun, LocateFixed, Save, Search, Wind } from 'lucide-react';
import { weatherApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import { weatherIcon } from '../components/weatherIcons';

const severityClass = {
  info: 'border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-500/10 dark:text-blue-100',
  warning: 'border-amber bg-amber/10 text-slate-900 dark:text-white',
  danger: 'border-red-600 bg-red-50 text-red-900 dark:bg-red-500/10 dark:text-red-100',
};

function TempBar({ min, max }) {
  const left = Math.max(0, Math.min(100, ((min - 0) / 50) * 100));
  const width = Math.max(8, Math.min(100 - left, ((max - min) / 50) * 100));
  return (
    <div className="h-2 rounded-full bg-gradient-to-r from-blue-500 via-amber to-red-600">
      <div className="h-2 rounded-full bg-white/80 dark:bg-[#101813]/80" style={{ marginLeft: `${left}%`, width: `${width}%` }} />
    </div>
  );
}

function ForecastCard({ day, today }) {
  const rainWidth = Math.min(100, (day.precipitation_mm / 80) * 100);
  return (
    <article className={`panel rounded-md p-4 ${today ? 'ring-2 ring-forest' : ''}`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-slate-500 dark:text-slate-300">
            {new Date(day.date).toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'short' })}
          </p>
          <h3 className="mt-1 text-lg font-extrabold">{day.condition}</h3>
        </div>
        <img className="h-12 w-12" src={weatherIcon(day.weathercode)} alt="" />
      </div>
      <div className="mt-4 grid gap-3">
        <div>
          <div className="mb-1 flex justify-between text-sm font-bold">
            <span>{Math.round(day.temp_min)}°C</span>
            <span>{Math.round(day.temp_max)}°C</span>
          </div>
          <TempBar min={day.temp_min} max={day.temp_max} />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-sm font-bold">
            <span>Rain</span>
            <span>{day.precipitation_mm} mm</span>
          </div>
          <div className="h-2 rounded-full bg-blue-100 dark:bg-blue-950">
            <div className="h-2 rounded-full bg-blue-600" style={{ width: `${rainWidth}%` }} />
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-md bg-forest/5 px-2 py-1 text-sm font-bold dark:bg-white/10">
          <Wind className="h-4 w-4" />
          {day.windspeed_kmh} km/h
        </span>
      </div>
    </article>
  );
}

export default function Weather() {
  const [form, setForm] = useState({ latitude: 28.6139, longitude: 77.209, region: 'North', save: true });
  const [forecast, setForecast] = useState([]);
  const [regions, setRegions] = useState(['North', 'South', 'East', 'West', 'Central']);
  const [loading, setLoading] = useState(false);
  const [usingSaved, setUsingSaved] = useState(true);
  const { pushToast } = useToast();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  useEffect(() => {
    weatherApi.regions().then((items) => items.length && setRegions(items)).catch(() => {});
    loadSaved();
  }, []);

  const loadSaved = async () => {
    setLoading(true);
    try {
      const response = await weatherApi.forecast();
      setForecast(response.daily);
      if (response.location) {
        setForm((current) => ({ ...current, ...response.location }));
      }
      setUsingSaved(true);
    } catch {
      setUsingSaved(false);
    } finally {
      setLoading(false);
    }
  };

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const useLocation = () => {
    if (!navigator.geolocation) {
      pushToast('Geolocation is unavailable. Choose a region and enter coordinates manually.', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        update('latitude', Number(position.coords.latitude.toFixed(5)));
        update('longitude', Number(position.coords.longitude.toFixed(5)));
        pushToast('Location captured', 'success');
      },
      () => pushToast('Location permission denied. Use the region selector and manual coordinates.', 'info'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const fetchWeather = async (event) => {
    event?.preventDefault();
    setLoading(true);
    try {
      if (form.save) {
        await weatherApi.saveLocation({ latitude: Number(form.latitude), longitude: Number(form.longitude), region: form.region });
      }
      const response = await weatherApi.forecast({ latitude: form.latitude, longitude: form.longitude });
      setForecast(response.daily);
      setUsingSaved(form.save);
      pushToast('Weather advisory updated', 'success');
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const tellAgriBot = (advisory) => {
    window.dispatchEvent(new CustomEvent('agrisense-chat-prefill', { detail: `Please advise me about this weather alert: ${advisory.message}` }));
    pushToast('Sent this advisory to AgriBot input', 'success');
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold">Weather Advisory</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">Seven-day crop weather guidance from Open-Meteo.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.8fr_1.35fr_0.95fr]">
        <aside className="panel rounded-md p-5">
          <h2 className="font-extrabold">Location</h2>
          <form className="mt-4 space-y-4" onSubmit={fetchWeather}>
            <button type="button" className="btn-secondary w-full" onClick={useLocation}>
              <LocateFixed className="h-4 w-4" />
              Use current location
            </button>
            <label className="block">
              <span className="label">Region</span>
              <select className="field mt-1" value={form.region} onChange={(event) => update('region', event.target.value)}>
                {regions.map((region) => <option key={region}>{region}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">Latitude</span>
              <input className="field mt-1" type="number" step="0.0001" value={form.latitude} onChange={(event) => update('latitude', event.target.value)} />
            </label>
            <label className="block">
              <span className="label">Longitude</span>
              <input className="field mt-1" type="number" step="0.0001" value={form.longitude} onChange={(event) => update('longitude', event.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={form.save} onChange={(event) => update('save', event.target.checked)} />
              Save this location
            </label>
            <button className="btn-primary w-full" disabled={loading}>
              <Search className="h-4 w-4" />
              {loading ? 'Loading...' : 'Get forecast'}
            </button>
          </form>
          {!usingSaved && (
            <div className="mt-4 rounded-md bg-forest/5 p-3 text-sm font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
              No saved location yet. Save one to show dashboard weather.
            </div>
          )}
        </aside>

        <section className="space-y-4">
          <div className="flex items-center gap-2 font-extrabold">
            <CloudSun className="h-5 w-5 text-forest dark:text-white" />
            7-day forecast
          </div>
          {forecast.map((day) => <ForecastCard key={day.date} day={day} today={day.date === today} />)}
          {!forecast.length && !loading && <div className="panel rounded-md p-6 text-sm font-semibold">Set a location to load your forecast.</div>}
        </section>

        <aside className="panel rounded-md p-5">
          <h2 className="font-extrabold">Advisories</h2>
          <div className="mt-4 space-y-3">
            {forecast.flatMap((day) =>
              day.advisories.map((advisory, index) => (
                <div key={`${day.date}-${index}`} className={`rounded-md border-l-4 p-3 ${severityClass[advisory.severity]}`}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="rounded-full bg-white/80 px-2 py-1 text-xs font-extrabold dark:bg-white/10">{advisory.crop_type}</span>
                    <span className="text-xs font-extrabold uppercase">{advisory.severity}</span>
                  </div>
                  <p className="text-sm font-semibold">{advisory.message}</p>
                  <button className="btn-secondary mt-3 h-9 w-full" onClick={() => tellAgriBot(advisory)}>
                    <Bot className="h-4 w-4" />
                    Tell AgriBot about this
                  </button>
                </div>
              )),
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
