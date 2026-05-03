import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CloudSun } from 'lucide-react';
import { weatherApi } from '../api/endpoints';
import { weatherIcon } from './weatherIcons';

export default function WeatherWidget() {
  const [forecast, setForecast] = useState(null);
  const [missingLocation, setMissingLocation] = useState(false);

  useEffect(() => {
    weatherApi.forecast()
      .then((response) => {
        setForecast(response.daily);
        setMissingLocation(false);
      })
      .catch(() => setMissingLocation(true));
  }, []);

  return (
    <section className="panel mb-6 rounded-md p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-extrabold">
          <CloudSun className="h-5 w-5 text-forest dark:text-white" />
          Weather Advisory
        </div>
        <Link className="text-sm font-bold text-forest dark:text-white" to="/weather">
          View full advisory
        </Link>
      </div>
      {missingLocation ? (
        <div className="rounded-md bg-forest/5 p-4 text-sm font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
          Set your location to load the 7-day weather advisory.
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {(forecast || []).map((day, index) => (
            <div
              key={day.date}
              className={`min-w-32 rounded-md border p-3 ${index === 0 ? 'border-forest' : 'border-black/10 dark:border-white/10'}`}
            >
              <p className="text-xs font-bold text-slate-500 dark:text-slate-300">
                {new Date(day.date).toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit' })}
              </p>
              <img className="my-2 h-9 w-9" src={weatherIcon(day.weathercode)} alt="" />
              <p className="text-sm font-extrabold">{Math.round(day.temp_max)}° / {Math.round(day.temp_min)}°</p>
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-200">{day.precipitation_mm} mm rain</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
