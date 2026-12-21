import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDown, ArrowUp, Cloud, CloudDrizzle, CloudFog,
  CloudLightning, CloudMoon, CloudRain, CloudSun, Compass, Droplets, Eye,
  Gauge, LocateFixed, MapPin, Moon, Navigation, RefreshCw, Search, Sparkles,
  Sun, Sunrise, Sunset, Thermometer, Wind, X, LoaderCircle, CalendarDays, LayoutDashboard, Bell, UserRound, Settings
} from "lucide-react";
import {
  describeWeather, getAirQuality, getWeather, searchPlaces, weatherMood,
  type Place, type WeatherData
} from "./weather";

const fallbackPlace: Place = {
  name: "Accra",
  country: "Ghana",
  admin1: "Greater Accra",
  latitude: 5.6037,
  longitude: -0.187,
  timezone: "Africa/Accra"
};

function WeatherIcon({ code, isDay = true, size = 22 }: { code: number; isDay?: boolean; size?: number }) {
  if ([95, 96, 99].includes(code)) return <CloudLightning size={size} strokeWidth={1.55} />;
  if ([61, 63, 65, 80, 81, 82].includes(code)) return <CloudRain size={size} strokeWidth={1.55} />;
  if ([51, 53, 55, 56, 57].includes(code)) return <CloudDrizzle size={size} strokeWidth={1.55} />;
  if ([45, 48].includes(code)) return <CloudFog size={size} strokeWidth={1.55} />;
  if (code === 0 && !isDay) return <Moon size={size} strokeWidth={1.55} />;
  if (code === 0) return <Sun size={size} strokeWidth={1.55} />;
  if ([1, 2].includes(code)) return isDay ? <CloudSun size={size} strokeWidth={1.55} /> : <CloudMoon size={size} strokeWidth={1.55} />;
  return <Cloud size={size} strokeWidth={1.55} />;
}

function formatHour(value: string) {
  const match = value.match(/T(\d{2}):(\d{2})/);
  if (!match) return value;
  const date = new Date(2000, 0, 1, Number(match[1]), Number(match[2]));
  return date.toLocaleTimeString([], { hour: "numeric" });
}

function formatDay(value: string, index: number) {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  return new Date(`${value}T12:00:00`).toLocaleDateString([], { weekday: "short" });
}

function formatClock(value: string) {
  const match = value.match(/T(\d{2}):(\d{2})/);
  if (!match) return "—";
  return new Date(2000, 0, 1, Number(match[1]), Number(match[2])).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatLocalTime(value: Date, timezone: string) {
  try {
    return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit", timeZone: timezone === "auto" ? undefined : timezone }).format(value);
  } catch {
    return value.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
}

function App() {
  const [place, setPlace] = useState<Place>(fallbackPlace);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [air, setAir] = useState<{ europeanAqi?: number; usAqi?: number; pm25?: number; pm10?: number } | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [airLoading, setAirLoading] = useState(false);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saved, setSaved] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("lumen-weather-saved") ?? "[]"); } catch { return []; }
  });
  const [now, setNow] = useState(new Date());

  const mood = weather ? weatherMood(weather.current.code, weather.current.isDay) : "cloud";
  const savedCurrent = saved.includes(`${place.name}, ${place.country}`);
  const day = weather?.daily[0];

  async function loadPlace(nextPlace: Place, refresh = false) {
    setPlace(nextPlace);
    setError("");
    if (refresh) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await getWeather(nextPlace);
      setWeather(result);
      setPlace(result.place);
      setAirLoading(true);
      getAirQuality(nextPlace).then(setAir).catch(() => setAir(null)).finally(() => setAirLoading(false));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Something went wrong while loading the forecast.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadPlace(fallbackPlace);
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  async function runSearch() {
    if (!query.trim()) return;
    setSearching(true);
    setError("");
    try {
      const found = await searchPlaces(query.trim());
      setResults(found);
      setSearchOpen(true);
      if (!found.length) setError("No matching places found. Try another city or region.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Location search failed.");
    } finally {
      setSearching(false);
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError("Location services are not supported by this browser.");
      return;
    }
    setError("");
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async position => {
        const nextPlace: Place = {
          name: "Your location",
          country: "Current position",
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          timezone: "auto"
        };
        await loadPlace(nextPlace);
      },
      () => {
        setLoading(false);
        setError("Location permission was unavailable. Search for a place instead.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  }

  function toggleSaved() {
    const key = `${place.name}, ${place.country}`;
    const next = savedCurrent ? saved.filter(item => item !== key) : [...saved, key];
    setSaved(next);
    localStorage.setItem("lumen-weather-saved", JSON.stringify(next));
  }

  const hourly = useMemo(() => weather?.hourly.slice(0, 18) ?? [], [weather]);
  const localTime = formatLocalTime(now, weather?.place.timezone ?? place.timezone);
  const uvLabel = day ? day.uv <= 2 ? "Low" : day.uv <= 5 ? "Moderate" : day.uv <= 7 ? "High" : day.uv <= 10 ? "Very high" : "Extreme" : "—";
  const aqiLabel = air?.europeanAqi === undefined ? "Unavailable" : air.europeanAqi <= 20 ? "Very good" : air.europeanAqi <= 40 ? "Good" : air.europeanAqi <= 60 ? "Fair" : air.europeanAqi <= 80 ? "Poor" : air.europeanAqi <= 100 ? "Very poor" : "Extremely poor";

  return (
    <main className={`app-shell mood-${mood}`}>
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="grain" />
      <aside className="side-rail" aria-label="Weather navigation">
        <a className="rail-brand" href="#" aria-label="Lumen Weather home"><span className="brand-mark"><span /></span></a>
        <a className="rail-link active" href="#overview" aria-label="Overview"><LayoutDashboard size={19} /></a>
        <a className="rail-link" href="#forecast" aria-label="Forecast"><CloudSun size={19} /></a>
        <a className="rail-link" href="#week" aria-label="Seven-day outlook"><CalendarDays size={19} /></a>
        <a className="rail-link" href="#intelligence" aria-label="Environmental intelligence"><Activity size={19} /></a>
        <a className="rail-link" href="#settings" aria-label="Settings"><Settings size={19} /></a>
      </aside>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Lumen Weather home">
          <span className="brand-mark"><span /></span>
          <span className="brand-copy"><strong>LUMEN</strong><small>WEATHER</small></span>
        </a>
        <div className="topbar-right">
          <span className="live-indicator"><i /> LIVE ATMOSPHERE</span>
          <button className="icon-button location-button" onClick={useMyLocation} aria-label="Use my location"><LocateFixed size={17} /></button>
        </div>
      </header>

      <section className="hero-layout" id="overview">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR WINDOW INTO THE ATMOSPHERE</div>
          <div className="place-line">
            <MapPin size={15} />
            <span>{place.name}{place.admin1 ? `, ${place.admin1}` : ""}{place.country ? `, ${place.country}` : ""}</span>
            <button className={`save-place ${savedCurrent ? "is-saved" : ""}`} onClick={toggleSaved} aria-label={savedCurrent ? "Remove saved place" : "Save place"}>{savedCurrent ? "SAVED" : "SAVE PLACE"}</button>
          </div>
          <div className="temperature-row">
            <div className="temperature">{loading ? "—" : Math.round(weather?.current.temperature ?? 0)}<span>°</span></div>
            <div className="condition-block">
              <div className="condition-icon"><WeatherIcon code={weather?.current.code ?? 2} isDay={weather?.current.isDay ?? true} size={34} /></div>
              <strong>{loading ? "Reading the sky" : describeWeather(weather?.current.code ?? 2)}</strong>
              <span>Feels like {loading ? "—" : Math.round(weather?.current.apparent ?? 0)}°</span>
            </div>
          </div>
          <p className="hero-description">{weather ? "A live reading of the atmosphere around you." : "Live atmospheric conditions are loading."}</p>
          <div className="hero-meta">
            <span><Clock3Icon /> {localTime} local time</span>
            <span><CalendarDays size={14} /> {now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</span>
          </div>
          <div className="hero-actions">
            <div className="search-wrap">
              <form className="search-box" onSubmit={event => { event.preventDefault(); runSearch(); }}>
                <Search size={17} />
                <input value={query} onChange={event => setQuery(event.target.value)} onFocus={() => results.length && setSearchOpen(true)} placeholder="Explore a city or place..." aria-label="Search locations" />
                {query && <button type="button" className="clear-search" onClick={() => { setQuery(""); setResults([]); setSearchOpen(false); }}><X size={15} /></button>}
                <button type="submit" className="search-submit" disabled={searching}>{searching ? <LoaderCircle className="spin" size={16} /> : "EXPLORE"}</button>
              </form>
              {searchOpen && results.length > 0 && <div className="search-results">
                {results.map((item, index) => <button key={`${item.latitude}-${item.longitude}-${index}`} onClick={() => { loadPlace(item); setSearchOpen(false); setQuery(""); }}>
                  <MapPin size={15} /><span><strong>{item.name}</strong><small>{[item.admin1, item.country].filter(Boolean).join(", ")}</small></span><ArrowUpRightIcon />
                </button>)}
              </div>}
            </div>
            <button className="use-location" onClick={useMyLocation}><Navigation size={15} /> MY LOCATION</button>
          </div>
          {error && <div className="error-note"><AlertTriangle size={15} /> {error}<button onClick={() => setError("")}><X size={14} /></button></div>}
        </div>

        <div className={`sky-stage globe-stage mood-${mood}`}>
          <div className="globe-topline"><span>3D ATMOSPHERIC OVERVIEW</span><span><i /> LIVE MODEL</span></div>
          <div className="globe-orbit globe-orbit-one" />
          <div className="globe-orbit globe-orbit-two" />
          <div className={`weather-scene scene-${mood}`} aria-hidden="true">
            {mood === "sun" && <div className="scene-sun"><div className="sun-core" /><div className="sun-corona" /><div className="sun-highlight" /></div>}
            {mood === "night" && <div className="scene-moon"><div className="moon-craters" /><div className="moon-highlight" /></div>}
            {(mood === "cloud" || mood === "rain" || mood === "storm") && <div className="scene-cloud">
              <div className="cloud-shadow" />
              <div className="cloud-puff puff-one" />
              <div className="cloud-puff puff-two" />
              <div className="cloud-puff puff-three" />
              <div className="cloud-puff puff-four" />
              <div className="cloud-puff puff-five" />
              <div className="cloud-highlight" />
              {mood === "rain" && <div className="rain-streaks"><i /><i /><i /><i /><i /><i /></div>}
              {mood === "storm" && <><div className="storm-flash" /><div className="lightning-bolt" /></>}
            </div>}
            <div className="scene-halo" />
            <div className="scene-floor" />
          </div>
          <div className="globe-stat globe-stat-left"><small>LOCAL TIME</small><strong>{localTime}</strong><span>{now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</span></div>
          <div className="globe-stat globe-stat-right"><small>WIND SPEED</small><strong>{weather ? Math.round(weather.current.windSpeed) : "—"} <em>km/h</em></strong><span>{weather ? Math.round(weather.current.windDirection) + "° direction" : "Awaiting data"}</span></div>
          <div className="globe-bottomline">
            <div><small>WEATHER PROFILE</small><strong>{loading ? "Reading the atmosphere" : describeWeather(weather?.current.code ?? 2)}</strong></div>
            <div><small>CLOUD COVER</small><strong>{weather ? Math.round(weather.current.cloudCover) + "%" : "—"}</strong></div>
          </div>
          <div className="sky-coordinate">{place.latitude.toFixed(3)}° {place.latitude >= 0 ? "N" : "S"} &nbsp; {Math.abs(place.longitude).toFixed(3)}° {place.longitude >= 0 ? "E" : "W"}</div>
        </div>
      </section>

      <section className="weather-console" id="conditions">
        <header className="console-heading">
          <div><span className="section-kicker">THE ATMOSPHERE, RIGHT NOW</span><h2>Conditions <em>in detail</em></h2></div>
          <button className="console-refresh" onClick={() => loadPlace(place, true)} disabled={refreshing || loading}>{refreshing ? <LoaderCircle size={15} className="spin" /> : <RefreshCw size={15} />}<span>{refreshing ? "UPDATING" : "REFRESH DATA"}</span></button>
        </header>
        <div className="reading-ledger">
          <div className="ledger-intro"><span>01 / LIVE MEASUREMENTS</span><p>Local atmospheric measurements, presented without the clutter.</p></div>
          <div className="ledger-grid">
            <div className="ledger-reading"><span>FEELS LIKE</span><strong>{weather ? Math.round(weather.current.apparent) + "°" : "—"}</strong><small>Perceived temperature</small><Thermometer /></div>
            <div className="ledger-reading"><span>HUMIDITY</span><strong>{weather ? Math.round(weather.current.humidity) + "%" : "—"}</strong><small>Relative moisture</small><Droplets /></div>
            <div className="ledger-reading"><span>WIND</span><strong>{weather ? Math.round(weather.current.windSpeed) : "—"}<i> km/h</i></strong><small>{weather ? Math.round(weather.current.windDirection) + "° direction" : "Surface wind"}</small><Wind /></div>
            <div className="ledger-reading"><span>PRESSURE</span><strong>{weather ? Math.round(weather.current.pressure) : "—"}<i> hPa</i></strong><small>Sea-level reference</small><Gauge /></div>
            <div className="ledger-reading"><span>CLOUD COVER</span><strong>{weather ? Math.round(weather.current.cloudCover) + "%" : "—"}</strong><small>Sky coverage</small><Cloud /></div>
            <div className="ledger-reading"><span>VISIBILITY</span><strong>{weather ? (weather.current.visibility / 1000).toFixed(1) : "—"}<i> km</i></strong><small>Atmospheric clarity</small><Eye /></div>
            <div className="ledger-reading"><span>WIND GUSTS</span><strong>{weather ? Math.round(weather.current.windGust) : "—"}<i> km/h</i></strong><small>Peak gust conditions</small><Wind /></div>
            <div className="ledger-reading"><span>RAINFALL</span><strong>{weather ? weather.current.precipitation.toFixed(1) : "—"}<i> mm</i></strong><small>Current precipitation</small><CloudRain /></div>
          </div>
        </div>
        <section className="hourly-observatory" id="forecast">
          <div className="observatory-heading"><div><span className="section-kicker">02 / THE NEXT HOURS</span><h3>A day in motion</h3></div><span>18-HOUR OUTLOOK</span></div>
          <div className="hourly-ribbon">
            {hourly.map((item, index) => <div className={"ribbon-hour " + (index === 0 ? "ribbon-current" : "")} key={item.time}>
              <span className="ribbon-time">{index === 0 ? "NOW" : formatHour(item.time)}</span>
              <div className="ribbon-weather"><WeatherIcon code={item.code} isDay={true} size={23} /></div>
              <strong>{Math.round(item.temperature)}°</strong>
              <span className="ribbon-rain"><Droplets size={11} />{Math.round(item.precipitationProbability)}%</span>
              <div className="ribbon-track"><i style={{ height: Math.max(12, Math.min(100, (item.temperature / 45) * 100)) + "%" }} /></div>
            </div>)}
          </div>
          <p className="observatory-note"><Activity size={14} /> Forecast values are model-based and update as new data becomes available.</p>
        </section>
      </section>
      <section className="forecast-atlas" id="week">
        <div className="atlas-title"><span className="section-kicker">03 / THE DAYS AHEAD</span><h2>Seven days, <em>at a glance.</em></h2><p>Temperature, rain probability and daily conditions.</p></div>
        <div className="atlas-list">
          {weather?.daily.map((item, index) => <div className="atlas-day" key={item.date}>
            <div className="atlas-date"><strong>{formatDay(item.date, index)}</strong><small>{new Date(item.date + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" })}</small></div>
            <div className="atlas-condition"><WeatherIcon code={item.code} size={23} /><span>{describeWeather(item.code)}</span></div>
            <div className="atlas-rain"><Droplets size={13} /><span>{Math.round(item.precipitationProbability)}%</span></div>
            <div className="atlas-temperature"><strong>{Math.round(item.high)}°</strong><div><i style={{ width: Math.max(14, Math.min(100, (item.high - item.low) * 5)) + "%" }} /></div><span>{Math.round(item.low)}°</span></div>
            <div className="atlas-uv"><small>UV INDEX</small><strong>{Math.round(item.uv)}</strong></div>
          </div>)}
          {!weather && <div className="loading-row"><LoaderCircle className="spin" size={18} /> Loading the seven-day outlook</div>}
        </div>
      </section>
      <section className="environment-atlas" id="intelligence">
        <div className="environment-heading"><span className="section-kicker">04 / ENVIRONMENTAL INTELLIGENCE</span><h2>More than <em>the forecast.</em></h2><p>Daylight and environmental signals for the selected location.</p></div>
        <div className="environment-layout">
          <div className="daylight-feature">
            <div className="environment-label"><Sun size={17} /><span>DAYLIGHT CYCLE</span></div>
            <h3>The sun's journey</h3>
            <div className="daylight-visual"><div className="daylight-arc" /><div className="daylight-sun"><Sun size={20} /></div><div className="daylight-ground" /></div>
            <div className="daylight-times">
              <div><Sunrise size={17} /><span><small>SUNRISE</small><strong>{day ? formatClock(day.sunrise) : "—"}</strong></span></div>
              <div><Sunset size={17} /><span><small>SUNSET</small><strong>{day ? formatClock(day.sunset) : "—"}</strong></span></div>
            </div>
          </div>
          <div className="environment-readouts">
            <div className="environment-readout"><div className="environment-label"><Sun size={16} /><span>ULTRAVIOLET INDEX</span></div><strong>{day ? Math.round(day.uv) : "—"}<small> / 11+</small></strong><span className="environment-status">{uvLabel}</span><div className="environment-meter"><i style={{ width: Math.min(100, (day?.uv ?? 0) * 10) + "%" }} /></div><p>Daily maximum UV intensity</p></div>
            <div className="environment-readout"><div className="environment-label"><Activity size={16} /><span>AIR QUALITY</span></div><strong>{air?.europeanAqi === undefined ? "—" : Math.round(air.europeanAqi)}<small> AQI</small></strong><span className="environment-status">{airLoading ? "Measuring..." : aqiLabel}</span><div className="environment-meter"><i style={{ width: Math.min(100, air?.europeanAqi ?? 0) + "%" }} /></div><p>{air?.pm25 !== undefined ? "PM2.5 " + air.pm25.toFixed(1) + " μg/m³ · PM10 " + (air.pm10?.toFixed(1) ?? "—") + " μg/m³" : "Air quality data when available"}</p></div>
            <div className="environment-readout"><div className="environment-label"><CloudRain size={16} /><span>PRECIPITATION CHANCE</span></div><strong>{day ? Math.round(day.precipitationProbability) : "—"}<small> %</small></strong><span className="environment-status">Daily probability</span><div className="environment-meter"><i style={{ width: (day?.precipitationProbability ?? 0) + "%" }} /></div><p>Maximum daily precipitation probability</p></div>
          </div>
        </div>
      </section>
      <section className="data-integrity-note">
        <div className="integrity-symbol"><Activity size={18} /></div>
        <div><span>DATA & CONTEXT</span><strong>Understand the conditions. Not just the numbers.</strong><p>Forecasts and environmental readings are supplied by Open-Meteo. They are informational model outputs, not official emergency warnings.</p></div>
        <span className="integrity-source">OPEN-METEO</span>
      </section>

      <footer className="footer" id="settings">
        <a className="brand footer-brand" href="#"><span className="brand-mark"><span /></span><span className="brand-copy"><strong>LUMEN</strong><small>WEATHER</small></span></a>
        <span>READ THE ATMOSPHERE.</span>
        <span>PART OF THE GRAND-LUMEN ECOSYSTEM</span>
      </footer>
    </main>
  );
}

function Metric({ icon, label, value, unit, detail }: { icon: React.ReactNode; label: string; value: string; unit?: string; detail: string }) {
  return <div className="metric-entry"><div className="metric-top"><span className="metric-icon">{icon}</span><span>{label}</span></div><div className="metric-value">{value}<small>{unit}</small></div><p>{detail}</p></div>;
}

function Clock3Icon() {
  return <span className="clock-dot">◷</span>;
}

function ArrowUpRightIcon() {
  return <span className="result-arrow">↗</span>;
}

export default App;