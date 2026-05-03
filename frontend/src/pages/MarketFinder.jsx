import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  LocateFixed,
  Map,
  Navigation,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { marketsApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';

const crops = ['Wheat', 'Rice', 'Tomato', 'Onion', 'Potato', 'Maize'];
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

function formatMoney(value) {
  return `₹${inr.format(Math.round(value || 0))}`;
}

function markerIcon(color) {
  return L.divIcon({
    className: '',
    html: `<span style="display:block;width:18px;height:18px;border-radius:999px;background:${color};border:3px solid white;box-shadow:0 6px 18px rgba(0,0,0,.28)"></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function trendMeta(trend) {
  if (trend === 'up') return { icon: TrendingUp, label: 'up', className: 'text-leaf', arrow: '▲' };
  if (trend === 'down') return { icon: TrendingDown, label: 'down', className: 'text-red-600', arrow: '▼' };
  return { icon: Navigation, label: 'stable', className: 'text-slate-500', arrow: '→' };
}

function buildChartData(history) {
  if (!history.length) return [];
  const rows = history.map((item) => ({
    date: new Date(item.recorded_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
    price: Number(item.price_per_kg.toFixed(2)),
    forecast: null,
  }));
  const last = history[history.length - 1];
  const previous = history[Math.max(0, history.length - 7)];
  const dailyDelta = (last.price_per_kg - previous.price_per_kg) / Math.max(1, history.length - Math.max(0, history.length - 7));
  const startDate = new Date(last.recorded_date);
  rows[rows.length - 1].forecast = Number(last.price_per_kg.toFixed(2));
  for (let index = 1; index <= 7; index += 1) {
    const nextDate = new Date(startDate);
    nextDate.setDate(startDate.getDate() + index);
    rows.push({
      date: nextDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
      price: null,
      forecast: Number((last.price_per_kg + dailyDelta * index).toFixed(2)),
    });
  }
  return rows;
}

function MarketMap({ farmerLocation, markets }) {
  const mapElement = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);

  useEffect(() => {
    if (!mapElement.current || mapRef.current) return;
    mapRef.current = L.map(mapElement.current, { scrollWheelZoom: false }).setView([23.5, 78.9], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(mapRef.current);
    layerRef.current = L.layerGroup().addTo(mapRef.current);
  }, []);

  useEffect(() => {
    if (!mapRef.current || !layerRef.current) return;
    layerRef.current.clearLayers();
    const bounds = [];
    if (Number.isFinite(farmerLocation.lat) && Number.isFinite(farmerLocation.lng)) {
      const farmerPoint = [Number(farmerLocation.lat), Number(farmerLocation.lng)];
      bounds.push(farmerPoint);
      L.marker(farmerPoint, { icon: markerIcon('#2563eb') }).bindPopup('Your location').addTo(layerRef.current);
    }
    markets.forEach((market) => {
      const point = [market.lat, market.lng];
      bounds.push(point);
      L.marker(point, { icon: markerIcon('#2f855a') })
        .bindPopup(`<strong>${market.name}</strong><br/>₹${market.current_price}/kg`)
        .addTo(layerRef.current);
    });
    if (bounds.length) mapRef.current.fitBounds(bounds, { padding: [30, 30], maxZoom: 9 });
  }, [farmerLocation, markets]);

  return <div ref={mapElement} className="h-[520px] min-h-[360px] overflow-hidden rounded-md border border-black/10 dark:border-white/10" />;
}

function RecommendationCard({ market, cropType, onToggleSave }) {
  const [expanded, setExpanded] = useState(false);
  const [history, setHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const { pushToast } = useToast();
  const meta = trendMeta(market.trend);
  const TrendIcon = meta.icon;
  const chartData = useMemo(() => buildChartData(history), [history]);

  const toggleExpanded = async () => {
    const next = !expanded;
    setExpanded(next);
    if (next && !history.length) {
      setLoadingHistory(true);
      try {
        setHistory(await marketsApi.prices(market.id, { crop_type: cropType, days: 30 }));
      } catch (error) {
        pushToast(error.message, 'error');
      } finally {
        setLoadingHistory(false);
      }
    }
  };

  return (
    <article className="panel rounded-md p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-forest text-sm font-extrabold text-white">#{market.rank}</span>
          <div>
            <h3 className="font-extrabold">{market.name}</h3>
            <p className="text-sm text-slate-500 dark:text-slate-300">{market.city}</p>
          </div>
        </div>
        <button className="btn-secondary h-9 px-3" aria-label="Bookmark market" onClick={() => onToggleSave(market)}>
          {market.saved ? <BookmarkCheck className="h-4 w-4 text-leaf" /> : <Bookmark className="h-4 w-4" />}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-md bg-forest/5 p-3 dark:bg-white/10">
          <p className="text-xs font-bold uppercase text-slate-500 dark:text-slate-300">Current price</p>
          <p className="mt-1 text-2xl font-extrabold text-forest dark:text-white">₹{market.current_price}/kg</p>
        </div>
        <div className="rounded-md bg-forest/5 p-3 dark:bg-white/10">
          <p className="text-xs font-bold uppercase text-slate-500 dark:text-slate-300">Distance</p>
          <p className="mt-2 text-sm font-extrabold">{market.distance_km.toFixed(1)} km away</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm font-bold">
        <span className={`inline-flex items-center gap-1 rounded-md bg-white px-2 py-1 shadow-sm dark:bg-white/10 ${meta.className}`}>
          <TrendIcon className="h-4 w-4" />
          {meta.arrow} {meta.label} {market.expected_change_pct > 0 ? '+' : ''}{market.expected_change_pct}%
        </span>
        <span className="rounded-md bg-white px-2 py-1 text-slate-700 shadow-sm dark:bg-white/10 dark:text-slate-200">{market.best_sell_day}</span>
      </div>

      <p className="mt-4 text-sm font-bold text-slate-700 dark:text-slate-200">
        Est. {formatMoney(market.net_revenue_estimate)} after transport
      </p>

      <button className="btn-secondary mt-4 w-full" onClick={toggleExpanded}>
        {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        {expanded ? 'Hide price chart' : 'Show price chart'}
      </button>

      {expanded && (
        <div className="mt-4 h-72 rounded-md bg-white p-3 dark:bg-[#101813]">
          {loadingHistory ? (
            <div className="h-full animate-pulse rounded-md bg-forest/10 dark:bg-white/10" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={36} />
                <Tooltip formatter={(value) => (value ? `₹${value}/kg` : '')} />
                <Legend />
                <ReferenceLine y={market.current_price} stroke="#d97706" strokeDasharray="4 4" />
                <Line dataKey="price" name="Price" type="monotone" stroke="#1a4731" strokeWidth={2} dot={false} connectNulls={false} />
                <Line dataKey="forecast" name="Forecast" type="monotone" stroke="#2563eb" strokeWidth={2} strokeDasharray="5 5" dot={false} connectNulls={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      )}
    </article>
  );
}

export default function MarketFinder() {
  const [form, setForm] = useState({ crop_type: 'Wheat', quantity_kg: 500, latitude: 28.6139, longitude: 77.209, max_distance_km: 200 });
  const [recommendations, setRecommendations] = useState([]);
  const [saved, setSaved] = useState([]);
  const [activeTab, setActiveTab] = useState('results');
  const [loading, setLoading] = useState(false);
  const { pushToast } = useToast();

  const farmerLocation = useMemo(() => ({ lat: Number(form.latitude), lng: Number(form.longitude) }), [form.latitude, form.longitude]);

  useEffect(() => {
    marketsApi.saved().then(setSaved).catch(() => setSaved([]));
  }, []);

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const useLocation = () => {
    if (!navigator.geolocation) {
      pushToast('Geolocation is not available in this browser. Enter coordinates manually.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        update('latitude', Number(position.coords.latitude.toFixed(5)));
        update('longitude', Number(position.coords.longitude.toFixed(5)));
        pushToast('Location captured', 'success');
      },
      () => pushToast('Location permission denied. Enter latitude and longitude manually.', 'error'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const findMarkets = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await marketsApi.recommend({
        crop_type: form.crop_type,
        latitude: form.latitude,
        longitude: form.longitude,
        quantity_kg: form.quantity_kg,
        max_distance_km: form.max_distance_km,
      });
      setRecommendations(response.map((item, index) => ({ ...item, rank: index + 1 })));
      setActiveTab('results');
      pushToast('Best markets ranked', 'success');
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleSave = async (market) => {
    try {
      if (market.saved) {
        await marketsApi.removeSaved(market.id);
        setSaved((items) => items.filter((item) => item.market.id !== market.id));
      } else {
        const savedMarket = await marketsApi.save(market.id);
        setSaved((items) => [savedMarket, ...items.filter((item) => item.market.id !== market.id)]);
      }
      setRecommendations((items) => items.map((item) => (item.id === market.id ? { ...item, saved: !item.saved } : item)));
    } catch (error) {
      pushToast(error.message, 'error');
    }
  };

  const openRoute = (market) => {
    window.open(`https://www.google.com/maps/dir/${form.latitude},${form.longitude}/${market.latitude},${market.longitude}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-3xl font-extrabold">Market Finder</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">Rank nearby mandis by price, distance, and XGBoost demand signal.</p>
        </div>
      </div>

      <form onSubmit={findMarkets} className="panel rounded-md p-5">
        <div className="grid gap-4 lg:grid-cols-5">
          <label>
            <span className="label">Crop type</span>
            <select className="field mt-1" value={form.crop_type} onChange={(event) => update('crop_type', event.target.value)}>
              {crops.map((crop) => <option key={crop}>{crop}</option>)}
            </select>
          </label>
          <label>
            <span className="label">Quantity {inr.format(form.quantity_kg)} kg</span>
            <input className="mt-3 w-full accent-forest" type="range" min="1" max="5000" step="10" value={form.quantity_kg} onChange={(event) => update('quantity_kg', Number(event.target.value))} />
          </label>
          <label>
            <span className="label">Latitude</span>
            <input className="field mt-1" type="number" step="0.0001" value={form.latitude} onChange={(event) => update('latitude', event.target.value)} />
          </label>
          <label>
            <span className="label">Longitude</span>
            <input className="field mt-1" type="number" step="0.0001" value={form.longitude} onChange={(event) => update('longitude', event.target.value)} />
          </label>
          <label>
            <span className="label">Max distance {form.max_distance_km} km</span>
            <input className="mt-3 w-full accent-forest" type="range" min="50" max="500" step="10" value={form.max_distance_km} onChange={(event) => update('max_distance_km', Number(event.target.value))} />
          </label>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" className="btn-secondary" onClick={useLocation}>
            <LocateFixed className="h-4 w-4" />
            Use my location
          </button>
          <button className="btn-primary" disabled={loading}>
            <Search className="h-4 w-4" />
            {loading ? 'Finding markets...' : 'Find best markets'}
          </button>
        </div>
      </form>

      <div className="mt-6 inline-flex rounded-md border border-black/10 bg-white p-1 dark:border-white/10 dark:bg-white/10">
        {[
          ['results', 'Ranked markets'],
          ['saved', 'Saved markets'],
        ].map(([key, label]) => (
          <button
            key={key}
            className={`rounded-md px-4 py-2 text-sm font-bold transition ${
              activeTab === key ? 'bg-forest text-white' : 'text-slate-600 hover:bg-forest/5 dark:text-slate-200 dark:hover:bg-white/10'
            }`}
            onClick={() => setActiveTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'results' ? (
        <section className="mt-4 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-4">
            {loading && [1, 2, 3, 4, 5].map((item) => <div key={item} className="panel h-48 animate-pulse rounded-md bg-forest/5 dark:bg-white/10" />)}
            {!loading && recommendations.map((market) => (
              <RecommendationCard key={market.id} market={market} cropType={form.crop_type} onToggleSave={toggleSave} />
            ))}
            {!loading && !recommendations.length && (
              <div className="panel rounded-md p-6 text-sm font-semibold text-slate-600 dark:text-slate-300">
                Choose your crop and location to compare the strongest mandi options.
              </div>
            )}
          </div>
          <div className="panel rounded-md p-4">
            <div className="mb-3 flex items-center gap-2 font-extrabold">
              <Map className="h-5 w-5 text-forest dark:text-white" />
              Nearby mandi map
            </div>
            <MarketMap farmerLocation={farmerLocation} markets={recommendations} />
          </div>
        </section>
      ) : (
        <section className="panel mt-4 rounded-md p-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {saved.map(({ market }) => (
              <div key={market.id} className="rounded-md border border-black/10 p-4 dark:border-white/10">
                <p className="font-extrabold">{market.name}</p>
                <p className="text-sm text-slate-500 dark:text-slate-300">{market.city}</p>
                <button className="btn-secondary mt-4 h-9 w-full" onClick={() => openRoute(market)}>
                  <Navigation className="h-4 w-4" />
                  Find route
                </button>
              </div>
            ))}
            {!saved.length && <p className="text-sm font-semibold text-slate-500 dark:text-slate-300">Bookmarked mandis appear here.</p>}
          </div>
        </section>
      )}
    </main>
  );
}
