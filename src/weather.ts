export type Place = {
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  timezone: string;
};

export type WeatherData = {
  place: Place;
  current: {
    time: string;
    temperature: number;
    apparent: number;
    humidity: number;
    precipitation: number;
    code: number;
    windSpeed: number;
    windDirection: number;
    pressure: number;
    cloudCover: number;
    visibility: number;
    windGust: number;
    isDay: boolean;
  };
  hourly: Array<{
    time: string;
    temperature: number;
    precipitationProbability: number;
    code: number;
    windSpeed: number;
  }>;
  daily: Array<{
    date: string;
    code: number;
    high: number;
    low: number;
    sunrise: string;
    sunset: string;
    uv: number;
    precipitationProbability: number;
  }>;
};

export function describeWeather(code: number) {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if ([45, 48].includes(code)) return "Misty";
  if ([51, 53, 55].includes(code)) return "Drizzle";
  if ([56, 57].includes(code)) return "Freezing drizzle";
  if ([61, 63, 65].includes(code)) return "Rain";
  if ([66, 67].includes(code)) return "Freezing rain";
  if ([71, 73, 75, 77].includes(code)) return "Snow";
  if ([80, 81, 82].includes(code)) return "Rain showers";
  if ([85, 86].includes(code)) return "Snow showers";
  if ([95, 96, 99].includes(code)) return "Thunderstorm";
  return "Atmospheric conditions";
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=7&language=en&format=json`);
  if (!response.ok) throw new Error("Location search is temporarily unavailable.");
  const data = await response.json();
  return (data.results ?? []).map((item: Record<string, unknown>) => ({
    name: String(item.name ?? ""),
    country: String(item.country ?? ""),
    admin1: item.admin1 ? String(item.admin1) : undefined,
    latitude: Number(item.latitude),
    longitude: Number(item.longitude),
    timezone: String(item.timezone ?? "auto")
  }));
}

export async function getWeather(place: Place): Promise<WeatherData> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure,cloud_cover,visibility,wind_gusts_10m,is_day",
    hourly: "temperature_2m,precipitation_probability,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "7"
  }).toString();
  const response = await fetch(url);
  if (!response.ok) throw new Error("Live forecast could not be loaded. Please try again.");
  const data = await response.json();
  const currentIndex = Math.max(0, data.hourly.time.findIndex((time: string) => time >= data.current.time));
  return {
    place: { ...place, timezone: data.timezone ?? place.timezone },
    current: {
      time: data.current.time,
      temperature: data.current.temperature_2m,
      apparent: data.current.apparent_temperature,
      humidity: data.current.relative_humidity_2m,
      precipitation: data.current.precipitation,
      code: data.current.weather_code,
      windSpeed: data.current.wind_speed_10m,
      windDirection: data.current.wind_direction_10m,
      pressure: data.current.surface_pressure,
      cloudCover: data.current.cloud_cover ?? 0,
      visibility: data.current.visibility ?? 0,
      windGust: data.current.wind_gusts_10m ?? data.current.wind_speed_10m,
      isDay: Boolean(data.current.is_day)
    },
    hourly: data.hourly.time.slice(currentIndex, currentIndex + 18).map((time: string, index: number) => {
      const i = currentIndex + index;
      return {
        time,
        temperature: data.hourly.temperature_2m[i],
        precipitationProbability: data.hourly.precipitation_probability[i] ?? 0,
        code: data.hourly.weather_code[i],
        windSpeed: data.hourly.wind_speed_10m[i]
      };
    }),
    daily: data.daily.time.map((date: string, index: number) => ({
      date,
      code: data.daily.weather_code[index],
      high: data.daily.temperature_2m_max[index],
      low: data.daily.temperature_2m_min[index],
      sunrise: data.daily.sunrise[index],
      sunset: data.daily.sunset[index],
      uv: data.daily.uv_index_max[index],
      precipitationProbability: data.daily.precipitation_probability_max[index] ?? 0
    }))
  };
}

export async function getAirQuality(place: Place) {
  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.search = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current: "european_aqi,us_aqi,pm2_5,pm10",
    timezone: "auto"
  }).toString();
  const response = await fetch(url);
  if (!response.ok) throw new Error("Air quality is not available for this location.");
  const data = await response.json();
  return {
    europeanAqi: data.current?.european_aqi as number | undefined,
    usAqi: data.current?.us_aqi as number | undefined,
    pm25: data.current?.pm2_5 as number | undefined,
    pm10: data.current?.pm10 as number | undefined
  };
}

export function weatherMood(code: number, isDay: boolean) {
  if ([95, 96, 99].includes(code)) return "storm";
  if ([61, 63, 65, 80, 81, 82, 51, 53, 55].includes(code)) return "rain";
  if ([45, 48, 3].includes(code)) return "cloud";
  if (code === 0 && !isDay) return "night";
  if (code <= 1) return "sun";
  return "cloud";
}