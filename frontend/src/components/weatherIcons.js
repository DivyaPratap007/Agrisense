const iconBase = 'https://cdn.jsdelivr.net/gh/basmilius/weather-icons/production/fill/svg';

export function weatherIcon(weathercode) {
  if (weathercode === 0) return `${iconBase}/clear-day.svg`;
  if ([1, 2].includes(weathercode)) return `${iconBase}/partly-cloudy-day.svg`;
  if (weathercode === 3) return `${iconBase}/overcast.svg`;
  if ([45, 48].includes(weathercode)) return `${iconBase}/fog.svg`;
  if ([51, 53, 55, 56, 57].includes(weathercode)) return `${iconBase}/drizzle.svg`;
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(weathercode)) return `${iconBase}/rain.svg`;
  if ([71, 73, 75, 77, 85, 86].includes(weathercode)) return `${iconBase}/snow.svg`;
  if ([95, 96, 99].includes(weathercode)) return `${iconBase}/thunderstorms.svg`;
  return `${iconBase}/not-available.svg`;
}
