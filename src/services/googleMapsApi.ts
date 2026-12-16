export interface GooglePlaceResult {
  id: string;
  name: string;
  formattedAddress: string;
  shortAddress: string;
  lat: number;
  lon: number;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri: string;
  websiteUri?: string;
  phone?: string;
  openingHours?: string;
  editorialSummary?: string;
  types: string[];
}

export interface GoogleRouteEstimate {
  distanceKm: number;
  durationText: string;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const placesCache = new Map<string, { data: GooglePlaceResult[]; expiresAt: number }>();

export function isGoogleMapsConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim());
}

function getGoogleMapsKey(): string | null {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
  return key || null;
}

interface PlacesNewApiItem {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  shortFormattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  websiteUri?: string;
  nationalPhoneNumber?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  editorialSummary?: { text?: string };
  types?: string[];
}

export async function searchGooglePlaces(
  textQuery: string,
  maxResultCount = 8
): Promise<GooglePlaceResult[]> {
  const apiKey = getGoogleMapsKey();
  const q = textQuery.trim();
  if (!apiKey || !q) return [];

  const cacheKey = `${q.toLowerCase()}::${maxResultCount}`;
  const cached = placesCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': [
          'places.id',
          'places.displayName',
          'places.formattedAddress',
          'places.shortFormattedAddress',
          'places.location',
          'places.rating',
          'places.userRatingCount',
          'places.googleMapsUri',
          'places.websiteUri',
          'places.nationalPhoneNumber',
          'places.regularOpeningHours.weekdayDescriptions',
          'places.editorialSummary',
          'places.types',
        ].join(','),
      },
      body: JSON.stringify({ textQuery: q, maxResultCount }),
      signal: controller.signal,
    });

    if (!res.ok) return [];
    const json = (await res.json()) as { places?: PlacesNewApiItem[] };
    const mapped: GooglePlaceResult[] = (json.places || [])
      .filter((p) => p.displayName?.text && p.location?.latitude !== undefined && p.location?.longitude !== undefined)
      .map((p) => {
        const lat = p.location!.latitude!;
        const lon = p.location!.longitude!;
        const name = p.displayName!.text!;
        const hoursList = p.regularOpeningHours?.weekdayDescriptions;
        const firstHour = hoursList?.[0]?.replace(/^Monday:\s*/i, '');
        return {
          id: p.id || `${name}-${lat}-${lon}`,
          name,
          formattedAddress: p.formattedAddress || '',
          shortAddress: p.shortFormattedAddress || p.formattedAddress || '',
          lat,
          lon,
          rating: p.rating,
          userRatingCount: p.userRatingCount,
          googleMapsUri:
            p.googleMapsUri ||
            `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`,
          websiteUri: p.websiteUri,
          phone: p.nationalPhoneNumber,
          openingHours: firstHour ? `Daily ~ ${firstHour}` : undefined,
          editorialSummary: p.editorialSummary?.text,
          types: p.types || [],
        };
      });

    placesCache.set(cacheKey, { data: mapped, expiresAt: Date.now() + CACHE_TTL_MS });
    return mapped;
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}

export async function lookupGooglePlaceLocation(
  placeName: string,
  contextCity?: string
): Promise<GooglePlaceResult | null> {
  const query = contextCity ? `${placeName}, ${contextCity}` : placeName;
  const list = await searchGooglePlaces(query, 1);
  return list[0] || null;
}

export async function computeGoogleRouteDistance(
  origin: string,
  destination: string
): Promise<GoogleRouteEstimate | null> {
  const apiKey = getGoogleMapsKey();
  if (!apiKey || !origin.trim() || !destination.trim()) return null;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 7500);

  try {
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration',
      },
      body: JSON.stringify({
        origin: { address: origin.trim() },
        destination: { address: destination.trim() },
        travelMode: 'DRIVE',
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;
    const json = (await res.json()) as {
      routes?: Array<{ distanceMeters?: number; duration?: string }>;
    };
    const route = json.routes?.[0];
    if (!route?.distanceMeters) return null;

    const distanceKm = Math.max(1, Math.round(route.distanceMeters / 1000));
    const sec = Number((route.duration || '0s').replace('s', '')) || 0;
    const hrs = Math.floor(sec / 3600);
    const mins = Math.round((sec % 3600) / 60);
    const durationText = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;

    return { distanceKm, durationText };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export function buildInteractiveMapEmbedUrl(params: {
  lat?: number;
  lon?: number;
  query: string;
}): string {
  const { lat, lon, query } = params;
  const q =
    typeof lat === 'number' && typeof lon === 'number'
      ? `${lat},${lon}`
      : query.trim();
  return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`;
}
