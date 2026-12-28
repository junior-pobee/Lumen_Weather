import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowLeft, Bookmark, ChevronLeft, ChevronRight, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, Compass, Droplets, Eye, Gauge, LocateFixed, MapPin, Moon, MoreHorizontal, Navigation, Search, Settings, Sun, Sunrise, Sunset, Thermometer, Wind } from "lucide-react";
import { describeWeather, getAirQuality, getWeather, searchPlaces, type Place, type WeatherData } from "./weather";

const fallbackPlace: Place = { name: "Accra", country: "Ghana", admin1: "Greater Accra", latitude: 5.6037, longitude: -0.187, timezone: "Africa/Accra" };

function WeatherIcon({ code, size = 24, isDay = true }: { code: number; size?: number; isDay?: boolean }) {
  if ([95, 96, 99].includes(code)) return <CloudLightning size={size} strokeWidth={1.6} />;
  if ([61, 63, 65, 80, 81, 82].includes(code)) return <CloudRain size={size} strokeWidth={1.6} />;
  if ([51, 53, 55, 56, 57].includes(code)) return <CloudDrizzle size={size} strokeWidth={1.6} />;
  if ([45, 48].includes(code)) return <CloudFog size={size} strokeWidth={1.6} />;
  if (code === 0 && !isDay) return <Moon size={size} strokeWidth={1.6} />;
  if (code === 0) return <Sun size={size} strokeWidth={1.6} />;
  if ([1, 2].includes(code)) return isDay ? <CloudSun size={size} strokeWidth={1.6} /> : <CloudMoon size={size} strokeWidth={1.6} />;
  return <Cloud size={size} strokeWidth={1.6} />;
}

function hourLabel(value: string) {
  const match = value.match(/T(\d{2}):(\d{2})/);
  return match ? new Date(2000, 0, 1, Number(match[1]), Number(match[2])).toLocaleTimeString([], { hour: "numeric" }) : value;
}

function clockLabel(value: string) {
  const match = value.match(/T(\d{2}):(\d{2})/);
  return match ? new Date(2000, 0, 1, Number(match[1]), Number(match[2])).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "—";
}

function dayLabel(value: string, index: number) {
  if (index === 0) return "Today";
  if (index === 1) return "Tomorrow";
  return new Date(value + "T12:00:00").toLocaleDateString([], { weekday: "short" });
}

function App() {
  const [place, setPlace] = useState<Place>(fallbackPlace);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [air, setAir] = useState<{ europeanAqi?: number; usAqi?: number; pm25?: number; pm10?: number } | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [screen, setScreen] = useState<"weather" | "forecast">("weather");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [temperatureUnit, setTemperatureUnit] = useState<"C" | "F">("C");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("lumen-weather-saved") ?? "[]"); } catch { return []; }
  });
  const [now, setNow] = useState(new Date());
  const day = weather?.daily[0];
  const hourly = useMemo(() => weather?.hourly.slice(0, 18) ?? [], [weather]);
  const savedCurrent = saved.includes(place.name + ", " + place.country);

  async function loadPlace(next: Place) {
    setPlace(next);
    setLoading(true);
    setError("");
    try {
      const data = await getWeather(next);
      setWeather(data);
      setPlace(data.place);
      getAirQuality(next).then(setAir).catch(() => setAir(null));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Weather readings are temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlace(fallbackPlace);
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);

  async function runSearch() {
    if (!query.trim()) return;
    try {
      const found = await searchPlaces(query.trim());
      setResults(found);
      setSearchOpen(true);
      if (!found.length) setError("No matching places found.");
    } catch {
      setError("Location search is temporarily unavailable.");
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError("Location services are not supported by this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(position => {
      loadPlace({ name: "Your location", country: "Current position", latitude: position.coords.latitude, longitude: position.coords.longitude, timezone: "auto" });
    }, () => setError("Location permission was unavailable."), { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  function toggleSaved() {
    const key = place.name + ", " + place.country;
    const next = savedCurrent ? saved.filter(item => item !== key) : [...saved, key];
    setSaved(next);
    localStorage.setItem("lumen-weather-saved", JSON.stringify(next));
  }

  const localTime = (() => {
    try { return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit", timeZone: weather?.place.timezone === "auto" ? undefined : weather?.place.timezone ?? place.timezone }).format(now); } catch { return now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  })();
  const uv = day?.uv ?? 0;
  const uvLabel = uv <= 2 ? "Low" : uv <= 5 ? "Moderate" : uv <= 7 ? "High" : uv <= 10 ? "Very high" : "Extreme";
  const rainHours = hourly.filter(item => item.precipitationProbability >= 35).length;
  const condition = weather ? describeWeather(weather.current.code) : "Rain Showers";
  const temperature = (value: number) => Math.round(temperatureUnit === "C" ? value : value * 9 / 5 + 32) + "°" + temperatureUnit;

  return (
    <main className="weather-shell">
      <div className="phone-view">
        <header className="topbar">
          <div className="brand-mark"><span className="brand-orbit"><i /></span><span>Lumen Weather</span></div>
          <button className="round-action" onClick={useMyLocation} aria-label="Use my location"><LocateFixed size={18} /></button>
        </header>

        <div className="location-line"><MapPin size={14} /><span>{place.name}{place.country ? ", " + place.country : ""}</span><button className={savedCurrent ? "save-place active" : "save-place"} onClick={toggleSaved} aria-label="Save place"><Bookmark size={16} /></button></div>

        {screen === "weather" && <>
          <section className="search-wrap">
            <form className="search-field" onSubmit={event => { event.preventDefault(); runSearch(); }}>
              <Search size={16} /><input value={query} onChange={event => setQuery(event.target.value)} onFocus={() => results.length && setSearchOpen(true)} placeholder="Search" aria-label="Search city" /><button type="submit" aria-label="Search city"><ChevronRight size={17} /></button>
            </form>
            {searchOpen && results.length > 0 && <div className="search-results">{results.map((item, index) => <button key={item.latitude + "-" + item.longitude + "-" + index} onClick={() => { loadPlace(item); setSearchOpen(false); setQuery(""); }}><MapPin size={14} /><span>{item.name}<small>{[item.admin1, item.country].filter(Boolean).join(", ")}</small></span></button>)}</div>}
          </section>

          <section className="current-weather">
            <div className="weather-illustration"><WeatherIcon code={weather?.current.code ?? 80} size={68} isDay={weather?.current.isDay ?? true} /></div>
            <div className="current-copy"><span className="condition-name">{loading ? "Updating weather" : condition}</span><strong>{loading ? "—" : temperature(weather?.current.temperature ?? 0)}</strong><small>Feels like {loading ? "—" : temperature(weather?.current.apparent ?? 0)}</small></div>
          </section>

          <section className="metric-panel">
            <div className="metric"><Wind /><strong>{weather ? Math.round(weather.current.windSpeed) + " km/h" : "—"}</strong><span>Wind speed</span></div>
            <div className="metric"><Gauge /><strong>{weather ? Math.round(weather.current.pressure) + " hPa" : "—"}</strong><span>Pressure</span></div>
            <div className="metric"><Sun /><strong>{day ? Math.round(day.uv) + " · " + uvLabel : "—"}</strong><span>UV index</span></div>
            <div className="metric"><Droplets /><strong>{weather ? weather.current.precipitation.toFixed(1) + " mm" : "—"}</strong><span>Precipitation</span></div>
            <div className="metric"><Activity /><strong>{air?.europeanAqi === undefined ? "—" : Math.round(air.europeanAqi)}</strong><span>Air quality</span></div>
            <div className="metric"><Eye /><strong>{weather ? (weather.current.visibility / 1000).toFixed(1) + " km" : "—"}</strong><span>Visibility</span></div>
            <div className="metric"><Cloud /><strong>{weather ? Math.round(weather.current.cloudCover) + "%" : "—"}</strong><span>Cloud cover</span></div>
            <div className="metric"><Wind /><strong>{weather ? Math.round(weather.current.windGust) + " km/h" : "—"}</strong><span>Wind gusts</span></div>
            <div className="metric"><Compass /><strong>{weather ? Math.round(weather.current.windDirection) + "°" : "—"}</strong><span>Wind direction</span></div>
            <div className="metric"><Thermometer /><strong>{weather ? temperature(weather.current.apparent) : "—"}</strong><span>Feels like</span></div>
            <div className="metric"><Droplets /><strong>{weather ? Math.round(weather.current.humidity) + "%" : "—"}</strong><span>Humidity</span></div>
            <div className="metric"><CloudRain /><strong>{day ? Math.round(day.precipitationProbability) + "%" : "—"}</strong><span>Rain chance</span></div>
          </section>
          <section className="detail-grid">
            <article className="detail-card"><div className="detail-title"><CloudSun size={17} /> Today's outlook</div><strong>{condition}</strong><p>High {day ? temperature(day.high) : "—"} · Low {day ? temperature(day.low) : "—"}</p><span>Rain probability: {day ? Math.round(day.precipitationProbability) + "%" : "—"}</span></article>
            <article className="detail-card"><div className="detail-title"><Sunrise size={17} /> Sun cycle</div><div className="detail-pair"><span>Sunrise<strong>{day ? clockLabel(day.sunrise) : "—"}</strong></span><span>Sunset<strong>{day ? clockLabel(day.sunset) : "—"}</strong></span></div></article>
            <article className="detail-card"><div className="detail-title"><Wind size={17} /> Wind conditions</div><div className="detail-pair"><span>Speed<strong>{weather ? Math.round(weather.current.windSpeed) + " km/h" : "—"}</strong></span><span>Gusts<strong>{weather ? Math.round(weather.current.windGust) + " km/h" : "—"}</strong></span></div></article>
            <article className="detail-card"><div className="detail-title"><Activity size={17} /> Air quality</div><strong>{air?.europeanAqi === undefined ? "Awaiting reading" : Math.round(air.europeanAqi) + " AQI"}</strong><p>US AQI: {air?.usAqi === undefined ? "—" : Math.round(air.usAqi)} · PM2.5: {air?.pm25 === undefined ? "—" : air.pm25.toFixed(1)}</p><span>PM10: {air?.pm10 === undefined ? "—" : air.pm10.toFixed(1)}</span></article>
          </section>

          <section className="sun-panel">
            <div className="sun-panel-head"><span>Sunrise</span><strong>{day ? clockLabel(day.sunrise) : "—"}</strong></div>
            <div className="sun-arc"><div className="sun-ball" /><span /></div>
            <div className="sun-panel-foot"><span><Sunrise size={15} />{day ? clockLabel(day.sunrise) : "—"}</span><span><Sunset size={15} />{day ? clockLabel(day.sunset) : "—"}</span></div>
          </section>
        </>}

        {screen === "forecast" && <>
          <section className="forecast-hero">
            <div className="forecast-title"><button className="back-button" onClick={() => setScreen("weather")}><ChevronLeft size={18} /></button><span>Rain Forecast</span><button className="round-action mini"><MoreHorizontal size={17} /></button></div>
            <div className="forecast-cloud"><CloudRain size={76} strokeWidth={1.2} /></div>
            <div className="temperature-gauge">
              <div className="gauge-ring"><div className="gauge-fill" /></div>
              <strong>{loading ? "—" : temperature(weather?.current.temperature ?? 0)}</strong>
              <span className="gauge-low">{day ? Math.round(day.low) : "—"}°</span><span className="gauge-high">{day ? Math.round(day.high) : "—"}°</span>
            </div>
          </section>
          <section className="daily-strip">{weather?.daily.slice(0, 5).map((item, index) => <div className={index === 0 ? "daily-card selected" : "daily-card"} key={item.date}><span>{dayLabel(item.date, index)}</span><WeatherIcon code={item.code} size={19} /><strong>{Math.round(item.high)}°</strong><small>{Math.round(item.low)}°</small></div>)}</section>
          <section className="hourly-panel"><div className="hourly-heading"><strong>{condition}</strong><span>{place.name} · {localTime}</span></div><div className="hourly-chart">{hourly.slice(0, 6).map((item, index) => <div className="hour-column" key={item.time}><strong>{Math.round(item.temperature)}°</strong><div className="hour-dot"><i style={{ bottom: Math.max(8, Math.min(72, (item.temperature - 10) * 3)) + "px" }} /></div><WeatherIcon code={item.code} size={17} /><span>{index === 0 ? "Now" : hourLabel(item.time)}</span></div>)}</div><div className="hourly-foot"><span>Rain chance</span><strong>{rainHours} rainy hours ahead</strong></div></section>
          <section className="forecast-extra"><div><Thermometer /><span>Feels like<strong>{weather ? Math.round(weather.current.apparent) + "°" : "—"}</strong></span></div><div><Wind /><span>Wind<strong>{weather ? Math.round(weather.current.windSpeed) + " km/h" : "—"}</strong></span></div><div><Droplets /><span>Humidity<strong>{weather ? Math.round(weather.current.humidity) + "%" : "—"}</strong></span></div></section>
        </>}



        {settingsOpen && <div className="settings-backdrop" onClick={() => setSettingsOpen(false)}><section className="settings-panel" onClick={event => event.stopPropagation()}><div className="settings-heading"><div><span>PERSONALIZE</span><h2>Settings</h2></div><button onClick={() => setSettingsOpen(false)} aria-label="Close settings">×</button></div><div className="setting-row"><div><strong>Temperature unit</strong><small>Choose how temperatures appear</small></div><div className="unit-switch"><button className={temperatureUnit === "C" ? "selected" : ""} onClick={() => setTemperatureUnit("C")}>°C</button><button className={temperatureUnit === "F" ? "selected" : ""} onClick={() => setTemperatureUnit("F")}>°F</button></div></div><div className="setting-row"><div><strong>Current location</strong><small>Refresh weather for your location</small></div><button className="setting-action" onClick={() => { useMyLocation(); setSettingsOpen(false); }}><LocateFixed size={16} /> Locate</button></div><div className="setting-row"><div><strong>Saved locations</strong><small>{saved.length} saved places</small></div><button className="setting-action" onClick={() => { setSettingsOpen(false); setScreen("weather"); }}>View</button></div><p className="settings-note">Lumen Weather · Live weather information</p></section></div>}

        {error && <div className="inline-error">{error}</div>}

        <nav className="bottom-nav" aria-label="Weather navigation">
          <button className={screen === "weather" ? "nav-item active" : "nav-item"} onClick={() => setScreen("weather")}><span><Cloud size={18} /></span>{screen === "weather" && <b>Weather</b>}</button>
          <button className={screen === "forecast" ? "nav-item active" : "nav-item"} onClick={() => setScreen("forecast")}><span><Sun size={18} /></span>{screen === "forecast" && <b>Forecast</b>}</button>
          <button className={settingsOpen ? "nav-item active" : "nav-item"} onClick={() => setSettingsOpen(true)} aria-label="Open settings"><span><Settings size={18} /></span></button>
        </nav>
      </div>
    </main>
  );
}

export default App;
