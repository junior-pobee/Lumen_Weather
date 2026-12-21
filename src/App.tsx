import { useEffect, useMemo, useState } from "react";
import { Activity, AlertTriangle, ArrowRight, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSun, Droplets, Eye, Gauge, LocateFixed, MapPin, Moon, Navigation, RefreshCw, Search, Sun, Sunrise, Sunset, Thermometer, Wind, X, LoaderCircle, Bookmark, Clock3, Compass, ChevronRight } from "lucide-react";
import { describeWeather, getAirQuality, getWeather, searchPlaces, weatherMood, type Place, type WeatherData } from "./weather";

const fallbackPlace: Place = { name: "Accra", country: "Ghana", admin1: "Greater Accra", latitude: 5.6037, longitude: -0.187, timezone: "Africa/Accra" };

function WeatherIcon({ code, isDay = true, size = 22 }: { code: number; isDay?: boolean; size?: number }) {
  if ([95, 96, 99].includes(code)) return <CloudLightning size={size} strokeWidth={1.6} />;
  if ([61, 63, 65, 80, 81, 82].includes(code)) return <CloudRain size={size} strokeWidth={1.6} />;
  if ([51, 53, 55, 56, 57].includes(code)) return <CloudDrizzle size={size} strokeWidth={1.6} />;
  if ([45, 48].includes(code)) return <CloudFog size={size} strokeWidth={1.6} />;
  if (code === 0 && !isDay) return <Moon size={size} strokeWidth={1.6} />;
  if (code === 0) return <Sun size={size} strokeWidth={1.6} />;
  if ([1, 2].includes(code)) return isDay ? <CloudSun size={size} strokeWidth={1.6} /> : <CloudMoon size={size} strokeWidth={1.6} />;
  return <Cloud size={size} strokeWidth={1.6} />;
}

function formatHour(value: string) {
  const match = value.match(/T(\d{2}):(\d{2})/);
  if (!match) return value;
  return new Date(2000, 0, 1, Number(match[1]), Number(match[2])).toLocaleTimeString([], { hour: "numeric" });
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
      setError(cause instanceof Error ? cause.message : "The weather service could not complete this reading.");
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
      if (!found.length) setError("No places matched that search. Try a nearby city or region.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Location search is unavailable right now.");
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
    navigator.geolocation.getCurrentPosition(async position => {
      await loadPlace({ name: "Your location", country: "Current position", latitude: position.coords.latitude, longitude: position.coords.longitude, timezone: "auto" });
    }, () => {
      setLoading(false);
      setError("Location permission was unavailable. Search for a place instead.");
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 });
  }

  function toggleSaved() {
    const key = `${place.name}, ${place.country}`;
    const next = savedCurrent ? saved.filter(item => item !== key) : [...saved, key];
    setSaved(next);
    localStorage.setItem("lumen-weather-saved", JSON.stringify(next));
  }

  const hourly = useMemo(() => weather?.hourly.slice(0, 18) ?? [], [weather]);
  const localTime = (() => {
    try { return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit", timeZone: weather?.place.timezone === "auto" ? undefined : weather?.place.timezone ?? place.timezone }).format(now); } catch { return now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  })();
  const uvLabel = day ? day.uv <= 2 ? "Low" : day.uv <= 5 ? "Moderate" : day.uv <= 7 ? "High" : day.uv <= 10 ? "Very high" : "Extreme" : "—";
  const aqiLabel = air?.europeanAqi === undefined ? "Unavailable" : air.europeanAqi <= 20 ? "Very good" : air.europeanAqi <= 40 ? "Good" : air.europeanAqi <= 60 ? "Fair" : air.europeanAqi <= 80 ? "Poor" : air.europeanAqi <= 100 ? "Very poor" : "Extremely poor";

  return (
    <main className={`field-app weather-${mood}`}>
      <header className="masthead">
        <a className="wordmark" href="#" aria-label="Lumen Weather home"><span className="wordmark-symbol"><i /></span><span>LUMEN <b>WEATHER</b></span></a>
        <div className="masthead-note"><span className="signal-dot" /> LIVE CONDITIONS <span className="masthead-date">{now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}</span></div>
        <button className="locate-control" onClick={useMyLocation}><LocateFixed size={17} /><span>USE MY LOCATION</span></button>
      </header>

      <section className="opening-scene" id="overview">
        <div className="opening-left">
          <div className="chapter-mark"><span>FIELD NOTES</span><i /> <span>01 — THE PRESENT</span></div>
          <div className="place-heading"><MapPin size={17} /><span>{place.name}{place.admin1 ? `, ${place.admin1}` : ""}{place.country ? `, ${place.country}` : ""}</span><button className={savedCurrent ? "saved-toggle active" : "saved-toggle"} onClick={toggleSaved}><Bookmark size={15} />{savedCurrent ? "SAVED" : "SAVE PLACE"}</button></div>
          <div className="hero-temperature">{loading ? "—" : Math.round(weather?.current.temperature ?? 0)}<sup>°</sup></div>
          <div className="weather-summary"><span className="summary-icon"><WeatherIcon code={weather?.current.code ?? 2} isDay={weather?.current.isDay ?? true} size={30} /></span><div><strong>{loading ? "Collecting the reading" : describeWeather(weather?.current.code ?? 2)}</strong><span>Feels like {loading ? "—" : Math.round(weather?.current.apparent ?? 0)}° · Local time {localTime}</span></div></div>
          <p className="opening-caption">{weather ? "The atmosphere, measured where you are." : "A fresh atmospheric reading is on its way."}</p>
          <div className="place-search">
            <form onSubmit={event => { event.preventDefault(); runSearch(); }}>
              <Search size={18} /><input value={query} onChange={event => setQuery(event.target.value)} onFocus={() => results.length && setSearchOpen(true)} placeholder="Find weather anywhere" aria-label="Search locations" />
              {query && <button type="button" className="clear-query" onClick={() => { setQuery(""); setResults([]); setSearchOpen(false); }}><X size={15} /></button>}
              <button className="search-go" type="submit" disabled={searching}>{searching ? <LoaderCircle size={17} className="spin" /> : <ArrowRight size={18} />}</button>
            </form>
            {searchOpen && results.length > 0 && <div className="place-results">{results.map((item, index) => <button key={`${item.latitude}-${item.longitude}-${index}`} onClick={() => { loadPlace(item); setSearchOpen(false); setQuery(""); }}><MapPin size={15} /><span><strong>{item.name}</strong><small>{[item.admin1, item.country].filter(Boolean).join(", ")}</small></span><ChevronRight size={16} /></button>)}</div>}
          </div>
          {error && <div className="field-error"><AlertTriangle size={15} />{error}<button onClick={() => setError("")}><X size={14} /></button></div>}
        </div>
        <div className={`weather-art art-${mood}`}>
          <div className="art-index"><span>ATMOSPHERIC STUDY</span><span>NO. 001 / {mood.toUpperCase()}</span></div>
          <div className="art-sun" />
          <div className="art-cloud art-cloud-a"><i /><i /><i /></div>
          <div className="art-cloud art-cloud-b"><i /><i /><i /></div>
          <div className="art-horizon" />
          <div className="art-land art-land-back" />
          <div className="art-land art-land-front" />
          <div className="art-coordinate">{place.latitude.toFixed(2)}° {place.latitude >= 0 ? "N" : "S"} / {Math.abs(place.longitude).toFixed(2)}° {place.longitude >= 0 ? "E" : "W"}</div>
          <div className="art-legend"><span>LIVE SKY COMPOSITION</span><span>{weather ? Math.round(weather.current.cloudCover) : "—"}% CLOUD COVER</span></div>
        </div>
      </section>

      <section className="instrument-section" id="conditions">
        <div className="section-intro"><div><span className="chapter-mark">02 — THE INSTRUMENT PANEL</span><h2>What the air<br /><em>is telling us.</em></h2></div><button className="refresh-action" onClick={() => loadPlace(place, true)} disabled={refreshing || loading}>{refreshing ? <LoaderCircle size={16} className="spin" /> : <RefreshCw size={16} />} UPDATE READING</button></div>
        <div className="instrument-board">
          <div className="instrument-main"><span className="instrument-label">THERMAL FEEL</span><strong>{weather ? Math.round(weather.current.apparent) : "—"}<small>°C</small></strong><p>Perceived temperature</p><Thermometer size={23} /></div>
          <div className="instrument-cell"><span>HUMIDITY</span><strong>{weather ? Math.round(weather.current.humidity) : "—"}<small>%</small></strong><Droplets /><p>Relative moisture</p></div>
          <div className="instrument-cell"><span>WIND VELOCITY</span><strong>{weather ? Math.round(weather.current.windSpeed) : "—"}<small>km/h</small></strong><Wind /><p>{weather ? Math.round(weather.current.windDirection) + "° direction" : "Surface movement"}</p></div>
          <div className="instrument-cell"><span>BAROMETRIC PRESSURE</span><strong>{weather ? Math.round(weather.current.pressure) : "—"}<small>hPa</small></strong><Gauge /><p>Sea-level pressure</p></div>
          <div className="instrument-cell"><span>VISIBILITY</span><strong>{weather ? (weather.current.visibility / 1000).toFixed(1) : "—"}<small>km</small></strong><Eye /><p>Atmospheric clarity</p></div>
          <div className="instrument-cell"><span>WIND GUST</span><strong>{weather ? Math.round(weather.current.windGust) : "—"}<small>km/h</small></strong><Wind /><p>Peak wind speed</p></div>
          <div className="instrument-cell"><span>PRECIPITATION</span><strong>{weather ? weather.current.precipitation.toFixed(1) : "—"}<small>mm</small></strong><CloudRain /><p>Current rainfall</p></div>
          <div className="instrument-cell"><span>CLOUD COVER</span><strong>{weather ? Math.round(weather.current.cloudCover) : "—"}<small>%</small></strong><Cloud /><p>Sky coverage</p></div>
        </div>
      </section>

      <section className="hourly-section" id="forecast">
        <div className="section-intro compact"><div><span className="chapter-mark">03 — THE HOURS AHEAD</span><h2>Weather in <em>motion.</em></h2></div><span className="section-aside">NEXT 18 HOURS / LOCAL TIME</span></div>
        <div className="hour-track">{hourly.map((item, index) => <div className={index === 0 ? "hour-sample current" : "hour-sample"} key={item.time}><span className="hour-label">{index === 0 ? "NOW" : formatHour(item.time)}</span><WeatherIcon code={item.code} size={25} /><strong>{Math.round(item.temperature)}°</strong><span className="hour-rain"><Droplets size={12} />{Math.round(item.precipitationProbability)}%</span></div>)}</div>
      </section>

      <section className="week-section" id="week">
        <div className="section-intro compact"><div><span className="chapter-mark">04 — THE LONGER VIEW</span><h2>The coming <em>week.</em></h2></div><p className="section-aside">Seven-day outlook for {place.name}</p></div>
        <div className="week-table"><div className="week-table-head"><span>DAY</span><span>CONDITION</span><span>RAIN</span><span>TEMPERATURE RANGE</span><span>UV</span></div>{weather?.daily.map((item, index) => <div className="week-line" key={item.date}><div className="week-date"><strong>{formatDay(item.date, index)}</strong><small>{new Date(item.date + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" })}</small></div><div className="week-condition"><WeatherIcon code={item.code} size={22} /><span>{describeWeather(item.code)}</span></div><span className="week-rain"><Droplets size={13} />{Math.round(item.precipitationProbability)}%</span><div className="week-range"><strong>{Math.round(item.high)}°</strong><i><b style={{ width: Math.max(14, Math.min(100, (item.high - item.low) * 5)) + "%" }} /></i><span>{Math.round(item.low)}°</span></div><span className="week-uv">{Math.round(item.uv)}</span></div>)}{!weather && <div className="week-loading"><LoaderCircle className="spin" size={18} /> Building the forecast</div>}</div>
      </section>

      <section className="environment-section" id="intelligence">
        <div className="environment-title"><span className="chapter-mark">05 — THE WORLD AROUND US</span><h2>Beyond the <em>temperature.</em></h2><p>Daylight, ultraviolet exposure and the quality of the air.</p></div>
        <div className="environment-grid">
          <div className="daylight-report"><div className="report-top"><Sun size={19} /><span>DAYLIGHT RECORD</span></div><h3>Sunrise to sunset</h3><div className="daylight-line"><span /><i /></div><div className="sun-times"><div><Sunrise size={18} /><span>FIRST LIGHT<strong>{day ? formatClock(day.sunrise) : "—"}</strong></span></div><div><Sunset size={18} /><span>LAST LIGHT<strong>{day ? formatClock(day.sunset) : "—"}</strong></span></div></div></div>
          <div className="environment-report"><span>ULTRAVIOLET INDEX</span><strong>{day ? Math.round(day.uv) : "—"}<small> / 11+</small></strong><b>{uvLabel}</b><div className="report-meter"><i style={{ width: Math.min(100, (day?.uv ?? 0) * 10) + "%" }} /></div><p>Daily maximum UV intensity</p></div>
          <div className="environment-report"><span>AIR QUALITY INDEX</span><strong>{air?.europeanAqi === undefined ? "—" : Math.round(air.europeanAqi)}<small> AQI</small></strong><b>{airLoading ? "Measuring" : aqiLabel}</b><div className="report-meter"><i style={{ width: Math.min(100, air?.europeanAqi ?? 0) + "%" }} /></div><p>{air?.pm25 !== undefined ? "PM2.5 " + air.pm25.toFixed(1) + " μg/m³ · PM10 " + (air.pm10?.toFixed(1) ?? "—") + " μg/m³" : "Air quality readings when available"}</p></div>
          <div className="environment-report"><span>PRECIPITATION CHANCE</span><strong>{day ? Math.round(day.precipitationProbability) : "—"}<small>%</small></strong><b>Daily probability</b><div className="report-meter"><i style={{ width: (day?.precipitationProbability ?? 0) + "%" }} /></div><p>Maximum daily precipitation probability</p></div>
        </div>
      </section>

      <footer className="field-footer"><a className="wordmark" href="#"><span className="wordmark-symbol"><i /></span><span>LUMEN <b>WEATHER</b></span></a><p>OBSERVE THE SKY. UNDERSTAND THE DAY.</p><span>GRAND-LUMEN ECOSYSTEM</span></footer>
    </main>
  );
}

export default App;
