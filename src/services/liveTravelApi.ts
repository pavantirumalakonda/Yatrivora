import {
  computeGoogleRouteDistance,
  isGoogleMapsConfigured,
  searchGooglePlaces,
} from './googleMapsApi';

export interface GeocodedPlace {
  name: string;
  displayName: string;
  lat: number;
  lon: number;
  country: string;
  countryCode: string;
  state: string;
  regionLabel: string;
}

export interface LiveAttraction {
  name: string;
  category: string;
  description: string;
  timings: string;
  entryFeeINR: number;
  rating: number;
  duration: string;
  bestTime: string;
  distanceKm: number;
  lat?: number;
  lon?: number;
  formattedAddress?: string;
  userRatingCount?: number;
  phone?: string;
  websiteUri?: string;
  mapsUrl: string;
  infoUrl?: string;
}

export interface LiveRestaurant {
  name: string;
  cuisine: string;
  specialty: string;
  avgCostForTwoINR: number;
  rating: number;
  area: string;
  dietary: string;
  lat?: number;
  lon?: number;
  formattedAddress?: string;
  userRatingCount?: number;
  phone?: string;
  websiteUri?: string;
  mapsUrl: string;
}

export interface LiveShelter {
  name: string;
  area: string;
  distanceFromCenter: string;
  stayKind: 'hotel' | 'resort' | 'hostel' | 'guest_house' | 'apartment';
  stars?: number;
  priceHintINR?: number;
  amenities: string[];
  description: string;
  lat?: number;
  lon?: number;
  formattedAddress?: string;
  userRatingCount?: number;
  phone?: string;
  websiteUri?: string;
  openingHours?: string;
  mapsUrl: string;
}

export interface LiveTransitHub {
  name: string;
  kind: 'train' | 'bus' | 'airways' | 'ships' | 'rental';
  mapsUrl: string;
}

export interface LiveDestinationData {
  place: GeocodedPlace;
  tagline: string;
  summary: string;
  wikiUrl?: string;
  attractions: LiveAttraction[];
  restaurants: LiveRestaurant[];
  shelters: LiveShelter[];
  transitHubs: LiveTransitHub[];
  fetchedAt: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const destinationCache = new Map<string, CacheEntry<LiveDestinationData>>();
const geocodeCache = new Map<string, CacheEntry<GeocodedPlace | null>>();

async function fetchJsonWithTimeout<T>(
  url: string,
  options: RequestInit = {},
  timeoutMs = 7000
): Promise<T | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export function buildGoogleMapsUrl(
  name: string,
  contextPlace: string,
  lat?: number,
  lon?: number
): string {
  const query =
    typeof lat === 'number' && typeof lon === 'number'
      ? `${name}, ${contextPlace}`
      : `${name} ${contextPlace}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface NominatimItem {
  display_name?: string;
  lat?: string;
  lon?: string;
  name?: string;
  type?: string;
  class?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state_district?: string;
    state?: string;
    country?: string;
    country_code?: string;
    suburb?: string;
    road?: string;
  };
  extratags?: {
    cuisine?: string;
    stars?: string;
    wikipedia?: string;
    opening_hours?: string;
  };
}

export async function geocodePlace(query: string): Promise<GeocodedPlace | null> {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return null;

  const cached = geocodeCache.get(normalized);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
    query.trim()
  )}&addressdetails=1&limit=1&accept-language=en`;

  const items = await fetchJsonWithTimeout<NominatimItem[]>(url, {}, 6500);
  const first = items?.[0];
  if (!first || !first.lat || !first.lon) {
    geocodeCache.set(normalized, { value: null, expiresAt: Date.now() + 60_000 });
    return null;
  }

  const addr = first.address || {};
  const shortName =
    first.name ||
    addr.city ||
    addr.town ||
    addr.village ||
    first.display_name?.split(',')[0]?.trim() ||
    query.trim();
  const state = addr.state || addr.state_district || addr.county || '';
  const country = addr.country || '';
  const countryCode = (addr.country_code || '').toLowerCase();
  const regionParts = [country, state].filter(Boolean);

  const place: GeocodedPlace = {
    name: shortName,
    displayName: first.display_name || shortName,
    lat: Number(first.lat),
    lon: Number(first.lon),
    country,
    countryCode,
    state,
    regionLabel: regionParts.length > 0 ? regionParts.join(' · ') : 'Verified Live Location',
  };

  geocodeCache.set(normalized, { value: place, expiresAt: Date.now() + CACHE_TTL_MS });
  return place;
}

export async function calculateRealRouteDistance(
  origin: string,
  destination: string
): Promise<{
  originPlace: GeocodedPlace;
  destinationPlace: GeocodedPlace;
  airKm: number;
  roadKm: number;
  durationText?: string;
} | null> {
  const [originPlace, destinationPlace, googleRoute] = await Promise.all([
    geocodePlace(origin),
    geocodePlace(destination),
    isGoogleMapsConfigured() ? computeGoogleRouteDistance(origin, destination) : Promise.resolve(null),
  ]);
  if (!originPlace || !destinationPlace) return null;

  const airKm = Math.max(
    10,
    Math.round(haversineKm(originPlace.lat, originPlace.lon, destinationPlace.lat, destinationPlace.lon))
  );
  const roadKm = googleRoute?.distanceKm || Math.max(15, Math.round(airKm * 1.22));

  return {
    originPlace,
    destinationPlace,
    airKm,
    roadKm,
    durationText: googleRoute?.durationText,
  };
}

interface WikiSummaryResponse {
  title?: string;
  extract?: string;
  description?: string;
  type?: string;
  content_urls?: {
    desktop?: { page?: string };
  };
}

interface WikiQueryResponse {
  query?: {
    pages?: Record<
      string,
      {
        pageid?: number;
        title?: string;
        extract?: string;
        fullurl?: string;
        coordinates?: Array<{ lat: number; lon: number }>;
      }
    >;
    search?: Array<{
      title?: string;
      snippet?: string;
      pageid?: number;
    }>;
  };
}

async function fetchWikipediaSummary(placeName: string): Promise<{
  summary: string;
  tagline: string;
  wikiUrl?: string;
}> {
  const directUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    placeName.replace(/\s+/g, '_')
  )}`;
  let data = await fetchJsonWithTimeout<WikiSummaryResponse>(directUrl, {}, 5000);

  if (!data || data.type === 'disambiguation' || !data.extract) {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `${placeName} city travel`
    )}&srlimit=1&format=json&origin=*`;
    const searchRes = await fetchJsonWithTimeout<WikiQueryResponse>(searchUrl, {}, 5000);
    const bestTitle = searchRes?.query?.search?.[0]?.title;
    if (bestTitle) {
      const retryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
        bestTitle.replace(/\s+/g, '_')
      )}`;
      data = await fetchJsonWithTimeout<WikiSummaryResponse>(retryUrl, {}, 5000);
    }
  }

  const extract = data?.extract?.trim() || '';
  const firstSentence =
    extract.split(/(?<=[.!?])\s+/)[0] ||
    data?.description ||
    `Real places, dining, stays & travel highlights in ${placeName}`;

  return {
    summary: extract,
    tagline: firstSentence.length > 150 ? `${firstSentence.slice(0, 147)}...` : firstSentence,
    wikiUrl: data?.content_urls?.desktop?.page,
  };
}

const WIKI_SKIP_PATTERN =
  /^(list of|history of|timeline of|20\d\d |19\d\d |\d{4} in )|(\b(?:constituency|taluk|tehsil|block|mandal|district|municipality|panchayat|division|census|lok sabha|vidhan sabha|subdistrict|metropolitan area|ward|airport|railway station)\b)/i;

async function fetchWikipediaNearbyPlaces(
  placeName: string,
  lat: number,
  lon: number,
  preferences?: string
): Promise<LiveAttraction[]> {
  const geoUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat}|${lon}&ggsradius=10000&ggslimit=18&prop=extracts|coordinates|info&inprop=url&exintro=1&explaintext=1&exsentences=2&format=json&origin=*`;

  const prefSearchUrl = preferences?.trim()
    ? `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        `${placeName} ${preferences.trim()}`
      )}&gsrlimit=8&prop=extracts|coordinates|info&inprop=url&exintro=1&explaintext=1&exsentences=2&format=json&origin=*`
    : null;

  const [geoData, prefData] = await Promise.all([
    fetchJsonWithTimeout<WikiQueryResponse>(geoUrl, {}, 5500),
    prefSearchUrl ? fetchJsonWithTimeout<WikiQueryResponse>(prefSearchUrl, {}, 5500) : Promise.resolve(null),
  ]);

  const results: LiveAttraction[] = [];
  const seen = new Set<string>();

  const collectPages = (
    pages:
      | Record<
          string,
          {
            title?: string;
            extract?: string;
            fullurl?: string;
            coordinates?: Array<{ lat: number; lon: number }>;
          }
        >
      | undefined,
    fromPreference: boolean
  ) => {
    if (!pages) return;
    for (const page of Object.values(pages)) {
      const title = page.title?.trim();
      const extract = page.extract?.trim();
      if (!title || !extract) continue;
      if (title.toLowerCase() === placeName.toLowerCase()) continue;
      if (WIKI_SKIP_PATTERN.test(title)) continue;

      const coord = page.coordinates?.[0];
      const distKm = coord
        ? Math.round(haversineKm(lat, lon, coord.lat, coord.lon) * 10) / 10
        : 2.5;

      // Reject preference search hits that are far away (> 45 km) and don't mention the place
      if (
        fromPreference &&
        coord &&
        distKm > 45 &&
        !extract.toLowerCase().includes(placeName.toLowerCase())
      ) {
        continue;
      }

      const key = title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const lower = `${title} ${extract}`.toLowerCase();
      const category = inferAttractionCategory(lower);

      results.push({
        name: title,
        category: fromPreference ? `${category} · Match` : category,
        description: extract.length > 210 ? `${extract.slice(0, 207)}...` : extract,
        timings: inferTimings(lower),
        entryFeeINR: inferEntryFeeINR(lower),
        rating: 4.6,
        duration: inferDuration(lower),
        bestTime: inferBestTime(lower),
        distanceKm: distKm,
        mapsUrl: buildGoogleMapsUrl(title, placeName, coord?.lat, coord?.lon),
        infoUrl: page.fullurl,
      });
    }
  };

  collectPages(prefData?.query?.pages, true);
  collectPages(geoData?.query?.pages, false);

  return results;
}

interface WikivoyageParseResponse {
  parse?: {
    title?: string;
    wikitext?: { '*'?: string };
  };
}

interface WikivoyageSearchResponse {
  query?: {
    search?: Array<{ title?: string }>;
  };
}

function cleanWikitext(raw?: string): string {
  if (!raw) return '';
  return raw
    .replace(/\[\[([^|\]]+\|)?([^\]]+)\]\]/g, '$2')
    .replace(/''+/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseINRPrice(priceStr?: string): number | undefined {
  if (!priceStr) return undefined;
  const rupeeMatch = priceStr.match(/(?:₹|Rs\.?|INR)\s*([0-9,]+)/i);
  if (rupeeMatch?.[1]) {
    const val = Number(rupeeMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(val) && val > 0) return val;
  }
  const usdMatch = priceStr.match(/\$\s*([0-9,]+)/);
  if (usdMatch?.[1]) {
    const val = Number(usdMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(val) && val > 0) return Math.round(val * 84);
  }
  const eurMatch = priceStr.match(/€\s*([0-9,]+)/);
  if (eurMatch?.[1]) {
    const val = Number(eurMatch[1].replace(/,/g, ''));
    if (!Number.isNaN(val) && val > 0) return Math.round(val * 91);
  }
  return undefined;
}

async function fetchWikivoyageGuideData(
  userQueryPlace: string,
  geocodedName: string,
  lat: number,
  lon: number
): Promise<{
  attractions: LiveAttraction[];
  restaurants: LiveRestaurant[];
  shelters: LiveShelter[];
}> {
  const candidates = Array.from(new Set([userQueryPlace.trim(), geocodedName.trim()].filter(Boolean)));
  let wikitext = '';

  for (const name of candidates) {
    const url = `https://en.wikivoyage.org/w/api.php?action=parse&page=${encodeURIComponent(
      name
    )}&redirects=1&prop=wikitext&format=json&origin=*`;
    const res = await fetchJsonWithTimeout<WikivoyageParseResponse>(url, {}, 5500);
    if (res?.parse?.wikitext?.['*']) {
      wikitext = res.parse.wikitext['*'];
      break;
    }
  }

  // Fallback search on Wikivoyage if exact title didn't resolve
  if (!wikitext) {
    const searchUrl = `https://en.wikivoyage.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      userQueryPlace.trim()
    )}&srlimit=1&format=json&origin=*`;
    const searchRes = await fetchJsonWithTimeout<WikivoyageSearchResponse>(searchUrl, {}, 4500);
    const title = searchRes?.query?.search?.[0]?.title;
    if (title && title.toLowerCase().includes(userQueryPlace.trim().toLowerCase().slice(0, 4))) {
      const url = `https://en.wikivoyage.org/w/api.php?action=parse&page=${encodeURIComponent(
        title
      )}&redirects=1&prop=wikitext&format=json&origin=*`;
      const res = await fetchJsonWithTimeout<WikivoyageParseResponse>(url, {}, 5000);
      wikitext = res?.parse?.wikitext?.['*'] || '';
    }
  }

  const attractions: LiveAttraction[] = [];
  const restaurants: LiveRestaurant[] = [];
  const shelters: LiveShelter[] = [];
  if (!wikitext) return { attractions, restaurants, shelters };

  const regex = /\{\{(see|do|eat|sleep|drink)\s*([\s\S]*?)\}\}/gi;
  let match: RegExpExecArray | null;
  const seen = new Set<string>();

  while ((match = regex.exec(wikitext)) !== null) {
    const kind = match[1].toLowerCase();
    const body = match[2];
    const fields: Record<string, string> = {};
    for (const part of body.split('|')) {
      const eq = part.indexOf('=');
      if (eq === -1) continue;
      const key = part.slice(0, eq).trim().toLowerCase();
      const val = cleanWikitext(part.slice(eq + 1));
      if (val) fields[key] = val;
    }

    const name = fields.name;
    if (!name) continue;
    const dedupeKey = `${kind}:${name.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const fLat = fields.lat ? Number(fields.lat) : undefined;
    const fLon = fields.long ? Number(fields.long) : undefined;
    const hasCoords =
      typeof fLat === 'number' && !Number.isNaN(fLat) && typeof fLon === 'number' && !Number.isNaN(fLon);
    const distKm = hasCoords ? Math.round(haversineKm(lat, lon, fLat!, fLon!) * 10) / 10 : 1.8;
    const mapsUrl = buildGoogleMapsUrl(name, geocodedName, hasCoords ? fLat : undefined, hasCoords ? fLon : undefined);

    if (kind === 'see' || kind === 'do') {
      const desc = fields.content || fields.directions || `Popular attraction in ${geocodedName}.`;
      const lower = `${name} ${desc}`.toLowerCase();
      attractions.push({
        name,
        category: inferAttractionCategory(lower),
        description: desc.length > 210 ? `${desc.slice(0, 207)}...` : desc,
        timings: fields.hours?.replace(/^\(Timings?:\s*/i, '').replace(/\)$/, '') || inferTimings(lower),
        entryFeeINR: parseINRPrice(fields.price) ?? inferEntryFeeINR(lower),
        rating: 4.7,
        duration: inferDuration(lower),
        bestTime: inferBestTime(lower),
        distanceKm: distKm,
        mapsUrl,
      });
    } else if (kind === 'eat' || kind === 'drink') {
      const desc = fields.content || 'Popular local dining spot';
      const lower = `${name} ${desc}`.toLowerCase();
      restaurants.push({
        name,
        cuisine: /veg/.test(lower)
          ? 'Vegetarian & Regional'
          : /cafe|coffee|bakery/.test(lower)
          ? 'Cafe & Bakery'
          : 'Local & Regional Cuisine',
        specialty: desc.length > 90 ? `${desc.slice(0, 87)}...` : desc,
        avgCostForTwoINR: parseINRPrice(fields.price) ?? 900,
        rating: 4.6,
        area: fields.address || fields.directions || geocodedName,
        dietary: /pure veg|vegetarian/.test(lower) ? 'Vegetarian Friendly' : 'Local & Multi-Cuisine',
        mapsUrl,
      });
    } else if (kind === 'sleep') {
      const desc = fields.content || `Well-located stay in ${geocodedName}.`;
      const lower = `${name} ${desc}`.toLowerCase();
      const stayKind: LiveShelter['stayKind'] = /hostel|dorm|backpacker/.test(lower)
        ? 'hostel'
        : /resort/.test(lower)
        ? 'resort'
        : /guest\s*house|homestay|cottage|lodge/.test(lower)
        ? 'guest_house'
        : 'hotel';

      shelters.push({
        name,
        area: `${fields.address || geocodedName} · ${distKm} km from center`,
        distanceFromCenter: `${distKm} km from ${geocodedName} center`,
        stayKind,
        priceHintINR: parseINRPrice(fields.price),
        amenities: ['Wi-Fi', 'Check-in Desk', /restaurant|dining|breakfast/i.test(desc) ? 'Dining On-Site' : 'Central Access'],
        description: desc.length > 180 ? `${desc.slice(0, 177)}...` : desc,
        mapsUrl,
      });
    }
  }

  return { attractions, restaurants, shelters };
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    osm_key?: string;
    osm_value?: string;
    street?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

async function fetchPhotonCategory(
  query: string,
  lat: number,
  lon: number,
  limit = 10
): Promise<Array<{ name: string; area: string; osmValue: string; distKm: number; lat: number; lon: number }>> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(
    query
  )}&lat=${lat}&lon=${lon}&limit=${limit}&lang=en`;
  const data = await fetchJsonWithTimeout<PhotonResponse>(url, {}, 5500);
  const out: Array<{ name: string; area: string; osmValue: string; distKm: number; lat: number; lon: number }> = [];

  for (const f of data?.features || []) {
    const name = f.properties?.name?.trim();
    const coords = f.geometry?.coordinates;
    if (!name || !coords) continue;
    const [fLon, fLat] = coords;
    const distKm = Math.round(haversineKm(lat, lon, fLat, fLon) * 10) / 10;
    if (distKm > 45) continue;
    const area =
      [f.properties?.street || f.properties?.district, f.properties?.city || f.properties?.county]
        .filter(Boolean)
        .join(', ') || '';
    out.push({
      name,
      area,
      osmValue: f.properties?.osm_value || '',
      distKm,
      lat: fLat,
      lon: fLon,
    });
  }
  return out;
}

function inferAttractionCategory(text: string): string {
  if (/temple|church|mosque|cathedral|shrine|monastery|pagoda|gurudwara/.test(text)) {
    return 'Heritage & Spiritual';
  }
  if (/fort|palace|castle|monument|ruins|memorial|citadel/.test(text)) {
    return 'Historic Landmark';
  }
  if (/museum|gallery|art|science|planetarium/.test(text)) {
    return 'Museum & Culture';
  }
  if (/beach|island|bay|lake|waterfall|falls|river|coast/.test(text)) {
    return 'Waterfront & Nature';
  }
  if (/park|garden|botanical|hill|peak|mountain|forest|sanctuary|zoo|valley/.test(text)) {
    return 'Nature & Scenic';
  }
  if (/market|bazaar|mall|square|plaza|promenade|street/.test(text)) {
    return 'Local Quarter & Market';
  }
  return 'Landmark & Sightseeing';
}

function inferTimings(text: string): string {
  if (/museum|gallery|palace|fort|zoo|garden/.test(text)) return '9:00 AM – 6:00 PM';
  if (/temple|shrine|mosque|church/.test(text)) return '6:00 AM – 8:30 PM';
  if (/market|bazaar|promenade/.test(text)) return '10:00 AM – 9:30 PM';
  return 'Open Daily · Daylight Recommended';
}

function inferEntryFeeINR(text: string): number {
  if (/museum|palace|fort|zoo|theme park/.test(text)) return 150;
  if (/garden|park|sanctuary|waterfall/.test(text)) return 50;
  return 0;
}

function inferDuration(text: string): string {
  if (/museum|zoo|sanctuary|beach|palace|garden/.test(text)) return '2.5 hrs';
  if (/park|fort|temple|market/.test(text)) return '1.5–2 hrs';
  return '1.5 hrs';
}

function inferBestTime(text: string): string {
  if (/beach|viewpoint|hill|peak|lake|promenade|fort|valley/.test(text)) return 'Sunrise / Sunset';
  if (/market|bazaar|street/.test(text)) return 'Evening';
  if (/museum|gallery/.test(text)) return 'Afternoon';
  return 'Morning';
}

async function fetchNominatimCategoryFallback(
  placeName: string,
  categoryTerm: string,
  limit = 6
): Promise<NominatimItem[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
    `${categoryTerm} in ${placeName}`
  )}&addressdetails=1&extratags=1&limit=${limit}&accept-language=en`;
  return (await fetchJsonWithTimeout<NominatimItem[]>(url, {}, 5500)) || [];
}

export async function fetchLiveDestinationData(
  destination: string,
  preferences?: string
): Promise<LiveDestinationData | null> {
  const cacheKey = `${destination.trim().toLowerCase()}::${(preferences || '').trim().toLowerCase()}`;
  const cached = destinationCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const place = await geocodePlace(destination);
  if (!place) return null;

  const isIndia = place.countryCode === 'in';
  const searchName = destination.trim();

  // Run Google Places (New), Wikipedia, Wikivoyage, and Photon live searches in parallel!
  const gMapsActive = isGoogleMapsConfigured();
  const prefSuffix = preferences?.trim() ? ` ${preferences.trim()}` : '';

  const [
    gAttractions,
    gRestaurants,
    gShelters,
    wikiSummary,
    wikiPlaces,
    wikivoyage,
    photonHotels,
    photonRestaurants,
    photonTransit,
  ] = await Promise.all([
    gMapsActive
      ? searchGooglePlaces(`tourist attractions in ${searchName}${prefSuffix}`, 8)
      : Promise.resolve([]),
    gMapsActive
      ? searchGooglePlaces(`restaurants in ${searchName}${prefSuffix}`, 8)
      : Promise.resolve([]),
    gMapsActive
      ? searchGooglePlaces(`hotels resorts hostels in ${searchName}`, 8)
      : Promise.resolve([]),
    fetchWikipediaSummary(searchName),
    fetchWikipediaNearbyPlaces(place.name, place.lat, place.lon, preferences),
    fetchWikivoyageGuideData(searchName, place.name, place.lat, place.lon),
    fetchPhotonCategory(`${searchName} hotel resort`, place.lat, place.lon, 10),
    fetchPhotonCategory(`${searchName} restaurant cafe`, place.lat, place.lon, 10),
    fetchPhotonCategory(`${searchName} railway station airport`, place.lat, place.lon, 6),
  ]);

  // 1. Merge Attractions (Google Places first, then Wikivoyage + Wikipedia)
  const mergedAttractions: LiveAttraction[] = [];
  const seenAttr = new Set<string>();

  for (const gp of gAttractions) {
    const k = gp.name.toLowerCase();
    if (seenAttr.has(k)) continue;
    seenAttr.add(k);
    const distKm = Math.round(haversineKm(place.lat, place.lon, gp.lat, gp.lon) * 10) / 10;
    const lower = `${gp.name} ${gp.types.join(' ')}`.toLowerCase();
    mergedAttractions.push({
      name: gp.name,
      category: inferAttractionCategory(lower),
      description:
        gp.editorialSummary ||
        `Verified Google Maps location at ${gp.formattedAddress || place.name}.`,
      timings: gp.openingHours || inferTimings(lower),
      entryFeeINR: inferEntryFeeINR(lower),
      rating: gp.rating || 4.6,
      duration: inferDuration(lower),
      bestTime: inferBestTime(lower),
      distanceKm: distKm,
      lat: gp.lat,
      lon: gp.lon,
      formattedAddress: gp.formattedAddress,
      userRatingCount: gp.userRatingCount,
      phone: gp.phone,
      websiteUri: gp.websiteUri,
      mapsUrl: gp.googleMapsUri,
    });
  }

  for (const attr of [...wikivoyage.attractions, ...wikiPlaces]) {
    const k = attr.name.toLowerCase();
    if (seenAttr.has(k)) continue;
    seenAttr.add(k);
    mergedAttractions.push(attr);
  }

  // 2. Merge Restaurants (Google Places first, then Wikivoyage + Photon OSM)
  const restaurants: LiveRestaurant[] = [];
  const seenR = new Set<string>();

  for (const gp of gRestaurants) {
    const k = gp.name.toLowerCase();
    if (seenR.has(k)) continue;
    seenR.add(k);
    restaurants.push({
      name: gp.name,
      cuisine: gp.types.includes('cafe') ? 'Cafe & Beverages' : 'Local & Multi-Cuisine',
      specialty: gp.editorialSummary || 'Popular local dishes & verified Google Maps spot',
      avgCostForTwoINR: isIndia ? 950 : 2800,
      rating: gp.rating || 4.5,
      area: gp.shortAddress || gp.formattedAddress || place.name,
      dietary: /veg|udupi|sagar|annapurna|saravana/i.test(gp.name)
        ? 'Vegetarian Friendly'
        : 'Veg & Non-Veg Options',
      lat: gp.lat,
      lon: gp.lon,
      formattedAddress: gp.formattedAddress,
      userRatingCount: gp.userRatingCount,
      phone: gp.phone,
      websiteUri: gp.websiteUri,
      mapsUrl: gp.googleMapsUri,
    });
  }

  for (const r of wikivoyage.restaurants) {
    if (seenR.has(r.name.toLowerCase())) continue;
    seenR.add(r.name.toLowerCase());
    restaurants.push(r);
  }
  for (const r of photonRestaurants) {
    if (seenR.has(r.name.toLowerCase())) continue;
    if (!['restaurant', 'cafe', 'fast_food', 'bakery'].includes(r.osmValue) && !/restaurant|cafe|bistro|kitchen|hotel|dhaba/i.test(r.name)) {
      continue;
    }
    seenR.add(r.name.toLowerCase());
    const isVeg = /veg|udupi|sagar|annapurna|saravana|chandan/i.test(r.name);
    restaurants.push({
      name: r.name,
      cuisine: r.osmValue === 'cafe' ? 'Cafe & Beverages' : 'Local & Regional Dining',
      specialty: 'Fresh Regional Specialties & Popular Plates',
      avgCostForTwoINR: isIndia ? (r.osmValue === 'cafe' ? 600 : 950) : 2800,
      rating: 4.5,
      area: r.area || place.name,
      dietary: isVeg ? 'Vegetarian Friendly' : 'Veg & Non-Veg Options',
      lat: r.lat,
      lon: r.lon,
      mapsUrl: buildGoogleMapsUrl(r.name, place.name, r.lat, r.lon),
    });
  }

  // 3. Merge Shelters (Google Places first, then Wikivoyage + Photon OSM)
  const shelters: LiveShelter[] = [];
  const seenS = new Set<string>();

  for (const gp of gShelters) {
    const k = gp.name.toLowerCase();
    if (seenS.has(k)) continue;
    seenS.add(k);
    const distKm = Math.round(haversineKm(place.lat, place.lon, gp.lat, gp.lon) * 10) / 10;
    const lowerName = `${gp.name} ${gp.types.join(' ')}`.toLowerCase();
    const stayKind: LiveShelter['stayKind'] = /hostel|zostel/.test(lowerName)
      ? 'hostel'
      : /resort/.test(lowerName)
      ? 'resort'
      : /guest|cottage|homestay/.test(lowerName)
      ? 'guest_house'
      : 'hotel';
    shelters.push({
      name: gp.name,
      area: `${gp.shortAddress || gp.formattedAddress || place.name} · ${distKm} km from center`,
      distanceFromCenter: `${distKm} km from ${place.name} center`,
      stayKind,
      stars: gp.rating ? Math.round(gp.rating) : undefined,
      amenities: ['Wi-Fi', '24/7 Reception', stayKind === 'resort' ? 'Resort Dining' : 'Google Verified'],
      description:
        gp.editorialSummary ||
        `Verified Google Maps stay at ${gp.formattedAddress || place.name}.`,
      lat: gp.lat,
      lon: gp.lon,
      formattedAddress: gp.formattedAddress,
      userRatingCount: gp.userRatingCount,
      phone: gp.phone,
      websiteUri: gp.websiteUri,
      openingHours: gp.openingHours,
      mapsUrl: gp.googleMapsUri,
    });
  }

  for (const s of wikivoyage.shelters) {
    if (seenS.has(s.name.toLowerCase())) continue;
    seenS.add(s.name.toLowerCase());
    shelters.push(s);
  }
  for (const h of photonHotels) {
    if (seenS.has(h.name.toLowerCase())) continue;
    if (!['hotel', 'resort', 'guest_house', 'hostel', 'motel', 'apartment'].includes(h.osmValue) && !/hotel|resort|inn|villa|cottage|lodge|hostel|stay/i.test(h.name)) {
      continue;
    }
    seenS.add(h.name.toLowerCase());
    const stayKind: LiveShelter['stayKind'] =
      h.osmValue === 'hostel' || /hostel|zostel/i.test(h.name)
        ? 'hostel'
        : h.osmValue === 'resort' || /resort/i.test(h.name)
        ? 'resort'
        : h.osmValue === 'guest_house' || /cottage|homestay|guest/i.test(h.name)
        ? 'guest_house'
        : 'hotel';
    shelters.push({
      name: h.name,
      area: `${h.area || place.name} · ${h.distKm} km from center`,
      distanceFromCenter: `${h.distKm} km from ${place.name} center`,
      stayKind,
      amenities: ['Wi-Fi', '24/7 Reception', stayKind === 'resort' ? 'Garden & Dining' : 'Central Access'],
      description: `Real ${stayKind.replace('_', ' ')} located in ${h.area || place.name}, ${h.distKm} km from center.`,
      lat: h.lat,
      lon: h.lon,
      mapsUrl: buildGoogleMapsUrl(h.name, place.name, h.lat, h.lon),
    });
  }

  // 4. Transit Hubs from Photon
  const transitHubs: LiveTransitHub[] = photonTransit.map((t) => ({
    name: t.name,
    kind:
      t.osmValue === 'aerodrome' || /airport/i.test(t.name)
        ? 'airways'
        : t.osmValue === 'station' || /railway|junction|station/i.test(t.name)
        ? 'train'
        : t.osmValue === 'bus_station' || /bus/i.test(t.name)
        ? 'bus'
        : 'rental',
    mapsUrl: buildGoogleMapsUrl(t.name, place.name, t.lat, t.lon),
  }));

  // 5. Fallback to Nominatim search if restaurants/hotels/attractions are still sparse
  if (restaurants.length < 3 || shelters.length < 3 || mergedAttractions.length < 4) {
    const [restFallback, hotelFallback, attrFallback] = await Promise.all([
      restaurants.length < 3
        ? fetchNominatimCategoryFallback(searchName, 'restaurant', 6)
        : Promise.resolve([]),
      shelters.length < 3
        ? fetchNominatimCategoryFallback(searchName, 'hotel', 6)
        : Promise.resolve([]),
      mergedAttractions.length < 4
        ? fetchNominatimCategoryFallback(searchName, 'tourist attraction', 6)
        : Promise.resolve([]),
    ]);

    for (const item of restFallback) {
      const name = item.name?.trim();
      if (!name || seenR.has(name.toLowerCase())) continue;
      seenR.add(name.toLowerCase());
      const area = item.address?.suburb || item.address?.road || place.name;
      restaurants.push({
        name,
        cuisine: item.extratags?.cuisine || 'Local & Regional Dining',
        specialty: 'Regional & Local Specialties',
        avgCostForTwoINR: isIndia ? 950 : 2800,
        rating: 4.5,
        area,
        dietary: 'Local & Multi-Cuisine',
        mapsUrl: buildGoogleMapsUrl(name, place.name, Number(item.lat), Number(item.lon)),
      });
    }

    for (const item of hotelFallback) {
      const name = item.name?.trim();
      if (!name || seenS.has(name.toLowerCase())) continue;
      seenS.add(name.toLowerCase());
      const area = item.address?.suburb || item.address?.road || place.name;
      const distKm =
        item.lat && item.lon
          ? Math.round(haversineKm(place.lat, place.lon, Number(item.lat), Number(item.lon)) * 10) / 10
          : 1.5;
      shelters.push({
        name,
        area: `${area} · ${distKm} km from center`,
        distanceFromCenter: `${distKm} km from ${place.name} center`,
        stayKind: item.type === 'hostel' ? 'hostel' : item.type === 'resort' ? 'resort' : 'hotel',
        amenities: ['Wi-Fi', '24/7 Reception', 'Central Access'],
        description: `Verified stay in ${area} near ${place.name} attractions.`,
        mapsUrl: buildGoogleMapsUrl(name, place.name, Number(item.lat), Number(item.lon)),
      });
    }

    for (const item of attrFallback) {
      const name = item.name?.trim();
      if (!name || seenAttr.has(name.toLowerCase())) continue;
      seenAttr.add(name.toLowerCase());
      mergedAttractions.push({
        name,
        category: 'Landmark & Sightseeing',
        description: item.display_name || `Popular landmark in ${place.name}.`,
        timings: item.extratags?.opening_hours || 'Daylight Hours',
        entryFeeINR: 0,
        rating: 4.5,
        duration: '2 hrs',
        bestTime: 'Morning / Sunset',
        distanceKm: 2,
        mapsUrl: buildGoogleMapsUrl(name, place.name, Number(item.lat), Number(item.lon)),
      });
    }
  }

  // 6. Requirement-based prioritization
  const prefTokens = (preferences || '')
    .toLowerCase()
    .split(/[\s,]+/)
    .filter((t) => t.length >= 3);

  if (prefTokens.length > 0) {
    mergedAttractions.sort((a, b) => {
      const aHay = `${a.name} ${a.category} ${a.description}`.toLowerCase();
      const bHay = `${b.name} ${b.category} ${b.description}`.toLowerCase();
      return (
        prefTokens.filter((t) => bHay.includes(t)).length -
        prefTokens.filter((t) => aHay.includes(t)).length
      );
    });
    restaurants.sort((a, b) => {
      const aHay = `${a.name} ${a.cuisine} ${a.dietary} ${a.specialty}`.toLowerCase();
      const bHay = `${b.name} ${b.cuisine} ${b.dietary} ${b.specialty}`.toLowerCase();
      return (
        prefTokens.filter((t) => bHay.includes(t)).length -
        prefTokens.filter((t) => aHay.includes(t)).length
      );
    });
  }

  const result: LiveDestinationData = {
    place,
    tagline: wikiSummary.tagline,
    summary: wikiSummary.summary,
    wikiUrl: wikiSummary.wikiUrl,
    attractions: mergedAttractions.slice(0, 12),
    restaurants: restaurants.slice(0, 10),
    shelters: shelters.slice(0, 10),
    transitHubs,
    fetchedAt: Date.now(),
  };

  destinationCache.set(cacheKey, { value: result, expiresAt: Date.now() + CACHE_TTL_MS });
  return result;
}
