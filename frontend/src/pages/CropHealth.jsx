import React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE_URL } from '../api/client';
import { healthApi } from '../api/endpoints';
import LoadingSkeleton from '../components/LoadingSkeleton';
import { useToast } from '../context/ToastContext';
import { AlertTriangle, Beaker, CalendarDays, Download, ImagePlus, Leaf, RotateCcw, ScanLine, Sprout, Stethoscope } from 'lucide-react';

const severityStyles = {
  mild: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-400/20 dark:text-yellow-200',
  moderate: 'bg-orange-100 text-orange-800 dark:bg-orange-400/20 dark:text-orange-200',
  severe: 'bg-red-100 text-red-800 dark:bg-red-400/20 dark:text-red-200',
  none: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200',
};

function SeverityBadge({ severity, healthy }) {
  const key = healthy ? 'none' : severity;
  return <span className={`rounded-md px-3 py-1 text-xs font-extrabold uppercase ${severityStyles[key] || severityStyles.none}`}>{healthy ? 'Healthy' : severity}</span>;
}

function ProgressRing({ value }) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="grid h-24 w-24 place-items-center rounded-full" style={{ background: `conic-gradient(#2f855a ${pct}%, #e5e7eb ${pct}% 100%)` }}>
      <div className="grid h-20 w-20 place-items-center rounded-full bg-white text-lg font-extrabold text-forest dark:bg-[#101813] dark:text-white">{pct.toFixed(0)}%</div>
    </div>
  );
}

function ResultCard({ scan, index }) {
  const [tab, setTab] = useState('organic');
  const reportUrl = `${API_BASE_URL}/health/scans/${scan.id}/report`;
  return (
    <article className="panel rounded-md p-4">
      {scan.severity === 'severe' ? (
        <div className="mb-4 flex items-center gap-2 rounded-md bg-red-600 px-4 py-3 text-sm font-extrabold text-white">
          <AlertTriangle className="h-5 w-5" />
          Contact your local agri officer
        </div>
      ) : null}
      <div className="grid gap-5 md:grid-cols-[220px_1fr]">
        <img src={scan.image_url} alt={scan.crop_name} className="h-56 w-full rounded-md object-cover" />
        <div>
          {index ? <p className="mb-2 text-sm font-extrabold text-slate-500">Scan #{index}</p> : null}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <h2 className={`text-3xl font-extrabold ${scan.is_healthy ? 'text-leaf' : 'text-red-600'}`}>{scan.disease_name}</h2>
              <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-300">{scan.crop_name}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <SeverityBadge severity={scan.severity} healthy={scan.is_healthy} />
                <span className="inline-flex items-center gap-2 rounded-md bg-slate-100 px-3 py-1 text-xs font-extrabold dark:bg-white/10">
                  <Stethoscope className="h-4 w-4" />
                  {scan.affected_part}
                </span>
              </div>
            </div>
            <ProgressRing value={scan.confidence_pct} />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {[
              ['organic', Leaf, 'Organic remedy'],
              ['chemical', Beaker, 'Chemical spray'],
              ['timeline', CalendarDays, 'Timeline'],
            ].map(([key, Icon, label]) => (
              <button key={key} className={tab === key ? 'btn-primary h-10' : 'btn-secondary h-10'} onClick={() => setTab(key)}>
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-md bg-slate-100 p-4 text-sm font-semibold leading-6 dark:bg-white/10">
            {tab === 'organic' ? scan.organic_remedy : null}
            {tab === 'chemical' ? scan.chemical_remedy : null}
            {tab === 'timeline' ? (
              <div className="grid gap-3 sm:grid-cols-3">
                {['Day 1', 'Day 7', 'Day 14'].map((day) => (
                  <div key={day} className="rounded-md bg-white p-3 dark:bg-[#101813]">
                    <p className="font-extrabold text-leaf">{day}</p>
                    <p className="mt-1">{scan.dosage_timeline}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a className="btn-primary" href={reportUrl} target="_blank" rel="noreferrer">
              <Download className="h-4 w-4" />
              Download PDF report
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}

function ResultSkeleton() {
  return (
    <div className="panel rounded-md p-4">
      <div className="grid gap-5 md:grid-cols-[220px_1fr]">
        <div className="h-56 animate-pulse rounded-md bg-slate-200 dark:bg-white/10" />
        <LoadingSkeleton rows={5} />
      </div>
    </div>
  );
}

export default function CropHealth() {
  const [batchMode, setBatchMode] = useState(false);
  const [cropName, setCropName] = useState('');
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [results, setResults] = useState([]);
  const [history, setHistory] = useState([]);
  const [expanded, setExpanded] = useState(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const { pushToast } = useToast();
  const sentinelRef = useRef(null);
  const inputRef = useRef(null);

  const loadHistory = useCallback(
    async (nextPage) => {
      if (historyLoading || !hasMore) return;
      setHistoryLoading(true);
      try {
        const data = await healthApi.scans(nextPage);
        setHistory((current) => (nextPage === 1 ? data.items : [...current, ...data.items]));
        setHasMore(nextPage * data.page_size < data.total);
        setPage(nextPage);
      } catch (error) {
        pushToast(error.message, 'error');
      } finally {
        setHistoryLoading(false);
      }
    },
    [hasMore, historyLoading, pushToast],
  );

  useEffect(() => {
    loadHistory(1);
  }, []);

  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && hasMore && !historyLoading) loadHistory(page + 1);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, historyLoading, loadHistory, page]);

  const setSelectedFiles = (selected) => {
    const next = Array.from(selected).slice(0, batchMode ? 5 : 1);
    setFiles(next);
    setPreviews(next.map((file) => URL.createObjectURL(file)));
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setSelectedFiles(event.dataTransfer.files);
  };

  const analyse = async () => {
    const formData = new FormData();
    formData.append('crop_name', cropName);
    if (batchMode) files.forEach((file) => formData.append('images', file));
    else formData.append('image', files[0]);
    setProcessing(true);
    setUploadProgress(0);
    try {
      const data = batchMode ? await healthApi.batchScan(formData, setUploadProgress) : await healthApi.scan(formData, setUploadProgress);
      const nextResults = Array.isArray(data) ? data : [data];
      setResults(nextResults);
      setHistory((current) => [...nextResults, ...current]);
      pushToast('Crop analysis complete', 'success');
    } catch (error) {
      pushToast(error.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  const reset = () => {
    setFiles([]);
    setPreviews([]);
    setResults([]);
    setUploadProgress(0);
    setCropName('');
  };

  const canAnalyse = files.length > 0 && cropName.trim() && !processing;

  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl font-extrabold">Crop Health Scan</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">Upload affected crop photos for AI-assisted disease diagnosis.</p>
        </div>
        <div className="panel flex rounded-md p-1">
          <button className={!batchMode ? 'btn-primary h-10' : 'btn-secondary h-10 border-0'} onClick={() => setBatchMode(false)}>
            Single scan
          </button>
          <button className={batchMode ? 'btn-primary h-10' : 'btn-secondary h-10 border-0'} onClick={() => setBatchMode(true)}>
            Batch scan
          </button>
        </div>
      </div>

      <section className="panel rounded-md p-5">
        <div
          className="grid cursor-pointer place-items-center rounded-md border-2 border-dashed border-leaf/50 bg-leaf/5 p-8 text-center"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
        >
          <ImagePlus className="h-12 w-12 text-leaf" />
          <p className="mt-3 text-lg font-extrabold">Drop crop image{batchMode ? 's' : ''} here or click to browse</p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">JPG, PNG, or WebP. Max 5MB each.</p>
          <input ref={inputRef} className="hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple={batchMode} onChange={(event) => setSelectedFiles(event.target.files)} />
        </div>
        {previews.length ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {previews.map((preview) => (
              <img key={preview} src={preview} alt="Preview" className="h-32 w-full rounded-md object-cover" />
            ))}
          </div>
        ) : null}
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto_auto]">
          <input className="field" value={cropName} onChange={(event) => setCropName(event.target.value)} placeholder="Crop name, e.g. Tomato" />
          <button className="btn-primary" disabled={!canAnalyse} onClick={analyse}>
            <ScanLine className="h-4 w-4" />
            Analyse crop
          </button>
          <button className="btn-secondary" onClick={reset}>
            <RotateCcw className="h-4 w-4" />
            Scan another crop
          </button>
        </div>
        {processing ? (
          <div className="mt-4">
            <div className="mb-2 flex justify-between text-sm font-bold">
              <span>{uploadProgress < 100 ? 'Uploading image' : 'AI processing'}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-md bg-slate-100 dark:bg-white/10">
              <div className="h-full bg-leaf transition-all" style={{ width: `${uploadProgress}%` }} />
            </div>
          </div>
        ) : null}
      </section>

      {processing ? <section className="mt-6"><ResultSkeleton /></section> : null}
      {results.length ? (
        <section className={`mt-6 grid gap-5 ${batchMode ? 'lg:grid-cols-2' : ''}`}>
          {results.map((scan, index) => (
            <ResultCard key={scan.id} scan={scan} index={batchMode ? index + 1 : null} />
          ))}
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Scan History</h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {history.map((scan) => (
            <button key={scan.id} className="panel rounded-md p-3 text-left" onClick={() => setExpanded(expanded?.id === scan.id ? null : scan)}>
              <img src={scan.image_url} alt={scan.crop_name} className="h-36 w-full rounded-md object-cover" />
              <div className="mt-3 flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-extrabold">{scan.crop_name}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{scan.disease_name}</p>
                  <p className="mt-1 text-xs font-bold text-slate-500">{new Date(scan.created_at).toLocaleDateString()}</p>
                </div>
                <SeverityBadge severity={scan.severity} healthy={scan.is_healthy} />
              </div>
            </button>
          ))}
        </div>
        {expanded ? (
          <div className="mt-5">
            <ResultCard scan={expanded} />
          </div>
        ) : null}
        {!history.length && !historyLoading ? (
          <div className="panel mt-4 grid min-h-48 place-items-center rounded-md p-8 text-center">
            <div>
              <Sprout className="mx-auto h-14 w-14 text-slate-300" />
              <p className="mt-3 font-extrabold">No crop scans yet.</p>
            </div>
          </div>
        ) : null}
        {historyLoading ? <div className="mt-4"><LoadingSkeleton rows={3} /></div> : null}
        <div ref={sentinelRef} className="h-6" />
      </section>
    </main>
  );
}
