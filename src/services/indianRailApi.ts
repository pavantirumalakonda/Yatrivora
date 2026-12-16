import { TransportFareQuote } from '../types';

export interface RailStationRef {
  code: string;
  name: string;
  platform?: string | null;
}

export interface RailClassFare {
  adult: number | null;
  child: number | null;
  tatkal: number | null;
}

export interface IndianRailTrain {
  number: string;
  name: string;
  fullName: string;
  type: string;
  category: string;
  from: RailStationRef;
  to: RailStationRef;
  departure: string;
  arrival: string;
  duration: string;
  durationMin: number;
  arrivalDayOffset: number;
  distanceKm: number;
  runDays: string[];
  classes: string[];
  fares: Record<string, RailClassFare>;
  pantry: boolean;
  special: boolean;
}

export interface IndianRailRouteResult {
  from: RailStationRef;
  to: RailStationRef;
  count: number;
  trains: IndianRailTrain[];
}

const CITY_TO_PRIMARY_STATION: Record<string, string[]> = {
  bangalore: ['SBC', 'SMVB', 'YPR'],
  bengaluru: ['SBC', 'SMVB', 'YPR'],
  chennai: ['MAS', 'MS'],
  mumbai: ['CSMT', 'LTT', 'MMCT'],
  bombay: ['CSMT', 'LTT', 'MMCT'],
  goa: ['MAO', 'KRMI', 'VSG'],
  madgaon: ['MAO'],
  delhi: ['NDLS', 'NZM', 'DLI'],
  'new delhi': ['NDLS', 'NZM'],
  hyderabad: ['SC', 'HYB', 'KCG'],
  secunderabad: ['SC'],
  kolkata: ['HWH', 'SDAH', 'KOAA'],
  calcutta: ['HWH', 'SDAH'],
  howrah: ['HWH'],
  jaipur: ['JP'],
  tirupati: ['TPTY'],
  pune: ['PUNE'],
  ahmedabad: ['ADI'],
  kochi: ['ERS', 'ERN'],
  ernakulam: ['ERS', 'ERN'],
  coimbatore: ['CBE'],
  madurai: ['MDU'],
  ooty: ['UAM', 'MTP'],
  udhagamandalam: ['UAM'],
  mettupalayam: ['MTP'],
  varanasi: ['BSB'],
  agra: ['AGC', 'AF'],
  lucknow: ['LKO', 'LJN'],
  patna: ['PNBE'],
  bhopal: ['BPL', 'RKMP'],
  indore: ['INDB'],
  nagpur: ['NGP'],
  visakhapatnam: ['VSKP'],
  vizag: ['VSKP'],
  vijayawada: ['BZA'],
  thiruvananthapuram: ['TVC'],
  trivandrum: ['TVC'],
  mysore: ['MYS'],
  mysuru: ['MYS'],
  mangalore: ['MAQ', 'MAJN'],
  mangaluru: ['MAQ', 'MAJN'],
  udaipur: ['UDZ'],
  jodhpur: ['JU'],
  amritsar: ['ASR'],
  chandigarh: ['CDG'],
  manali: ['CDG'],
  dehradun: ['DDN'],
  haridwar: ['HW'],
  rishikesh: ['YNRK'],
  guwahati: ['GHY'],
  bhubaneswar: ['BBS'],
  puri: ['PURI'],
  surat: ['ST'],
  vadodara: ['BRC'],
  kanyakumari: ['CAPE'],
  rameswaram: ['RMM'],
  pondicherry: ['PDY'],
  puducherry: ['PDY'],
  salem: ['SA'],
  trichy: ['TPJ'],
  tiruchirappalli: ['TPJ'],
  kozhikode: ['CLT'],
  calicut: ['CLT'],
  kannur: ['CAN'],
  thrissur: ['TCR'],
  munnar: ['AWY', 'ERS'],
  aluva: ['AWY'],
  coorg: ['MYS'],
  hubli: ['UBL'],
  hubballi: ['UBL'],
  belagavi: ['BGM'],
  vasco: ['VSG'],
  shimla: ['SML', 'KLK'],
  kalka: ['KLK'],
  jammu: ['JAT'],
  katra: ['SVDK'],
  shirdi: ['SNSI'],
  nashik: ['NK'],
  aurangabad: ['AWB'],
  rajkot: ['RJT'],
  jaisalmer: ['JSM'],
  bikaner: ['BKN'],
  ajmer: ['AII'],
  kota: ['KOTA'],
  kanpur: ['CNB'],
  prayagraj: ['PRYJ'],
  allahabad: ['PRYJ'],
  gorakhpur: ['GKP'],
  ranchi: ['RNC'],
  raipur: ['R'],
  bilaspur: ['BSP'],
};

const CACHE_TTL_MS = 15 * 60 * 1000;
const routeTrainsCache = new Map<
  string,
  { data: IndianRailRouteResult; expiresAt: number }
>();

export function isIndianRailApiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_APISH_API_KEY?.trim());
}

function getApiShKey(): string | null {
  return import.meta.env.VITE_APISH_API_KEY?.trim() || null;
}

function getRailApiBaseUrl(): string {
  // Uses Vite dev/preview proxy (/api/indian-rail -> https://api.api.sh/indian-rail) to avoid CORS
  return '/api/indian-rail/v1';
}

interface RawTrainsApiResponse {
  from?: { code?: string; name?: string };
  to?: { code?: string; name?: string };
  count?: number;
  trains?: Array<{
    number?: string;
    name?: string;
    full_name?: string;
    type?: string;
    category?: string;
    from?: { code?: string; name?: string; platform?: string | null };
    to?: { code?: string; name?: string; platform?: string | null };
    departure?: string;
    arrival?: string;
    duration?: string;
    duration_min?: number;
    arrival_day_offset?: number;
    distance_km?: number;
    run_days?: string[];
    classes?: string[];
    fares?: Record<string, { adult?: number | null; child?: number | null; tatkal?: number | null }>;
    pantry?: boolean;
    special?: boolean;
  }>;
}

interface RawStationsResponse {
  stations?: Array<{ code?: string; name?: string }>;
}

async function resolveStationCandidates(input: string): Promise<string[]> {
  const trimmed = input.trim();
  if (!trimmed) return [];

  // Direct station code like "SBC", "MAS", "NDLS"
  if (/^[A-Za-z]{2,5}$/.test(trimmed)) {
    const upper = trimmed.toUpperCase();
    const mapped = CITY_TO_PRIMARY_STATION[trimmed.toLowerCase()];
    return mapped ? Array.from(new Set([upper, ...mapped])) : [upper];
  }

  // Format like "SBC - Bengaluru" or "Ksr Bengaluru (SBC)"
  const parenCode = trimmed.match(/\(([A-Z]{2,5})\)/);
  if (parenCode?.[1]) return [parenCode[1]];
  const prefixCode = trimmed.match(/^([A-Z]{2,5})\s*[-–]/);
  if (prefixCode?.[1]) return [prefixCode[1]];

  // City alias map
  const lower = trimmed.toLowerCase().replace(/\s+(city|jn|junction|central)$/i, '').trim();
  if (CITY_TO_PRIMARY_STATION[lower]) {
    return CITY_TO_PRIMARY_STATION[lower];
  }

  // Fallback to api.sh /indian-rail/v1/stations lookup
  const apiKey = getApiShKey();
  if (!apiKey) return [];
  try {
    const res = await fetch(
      `${getRailApiBaseUrl()}/stations?q=${encodeURIComponent(trimmed)}`,
      { headers: { 'X-API-Key': apiKey } }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as RawStationsResponse;
    const codes = (json.stations || [])
      .map((s) => s.code?.trim().toUpperCase())
      .filter((c): c is string => Boolean(c));
    return codes.slice(0, 2);
  } catch {
    return [];
  }
}

async function queryTrainsPair(
  fromCode: string,
  toCode: string,
  apiKey: string
): Promise<IndianRailRouteResult | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const url = `${getRailApiBaseUrl()}/trains?from=${encodeURIComponent(
      fromCode
    )}&to=${encodeURIComponent(toCode)}`;
    const res = await fetch(url, {
      headers: {
        'X-API-Key': apiKey,
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as RawTrainsApiResponse;
    const rawTrains = json.trains || [];

    const trains: IndianRailTrain[] = rawTrains.map((t) => {
      const fares: Record<string, RailClassFare> = {};
      for (const [cls, f] of Object.entries(t.fares || {})) {
        fares[cls] = {
          adult: typeof f?.adult === 'number' ? f.adult : null,
          child: typeof f?.child === 'number' ? f.child : null,
          tatkal: typeof f?.tatkal === 'number' ? f.tatkal : null,
        };
      }
      return {
        number: t.number || '',
        name: t.name || 'Express',
        fullName: t.full_name || t.name || 'Indian Railways Train',
        type: t.type || 'EXPRESS',
        category: t.category || 'Express',
        from: {
          code: t.from?.code || fromCode,
          name: t.from?.name || fromCode,
          platform: t.from?.platform,
        },
        to: {
          code: t.to?.code || toCode,
          name: t.to?.name || toCode,
          platform: t.to?.platform,
        },
        departure: t.departure || '--:--',
        arrival: t.arrival || '--:--',
        duration: t.duration || '--:--',
        durationMin: Number(t.duration_min) || 0,
        arrivalDayOffset: Number(t.arrival_day_offset) || 0,
        distanceKm: Number(t.distance_km) || 0,
        runDays: Array.isArray(t.run_days) ? t.run_days : [],
        classes: Array.isArray(t.classes) ? t.classes : [],
        fares,
        pantry: Boolean(t.pantry),
        special: Boolean(t.special),
      };
    });

    return {
      from: {
        code: json.from?.code || fromCode,
        name: json.from?.name || fromCode,
      },
      to: {
        code: json.to?.code || toCode,
        name: json.to?.name || toCode,
      },
      count: trains.length,
      trains,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchIndianRailTrainsBetween(
  originInput: string,
  destinationInput: string
): Promise<IndianRailRouteResult | null> {
  const apiKey = getApiShKey();
  if (!apiKey || !originInput.trim() || !destinationInput.trim()) return null;

  const cacheKey = `${originInput.trim().toLowerCase()}::${destinationInput.trim().toLowerCase()}`;
  const cached = routeTrainsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const [fromCodes, toCodes] = await Promise.all([
    resolveStationCandidates(originInput),
    resolveStationCandidates(destinationInput),
  ]);

  if (fromCodes.length === 0 || toCodes.length === 0) return null;

  // Try primary station pair first, then alternate terminal pairs if 0 trains found
  let bestResult: IndianRailRouteResult | null = null;
  for (const fc of fromCodes.slice(0, 2)) {
    for (const tc of toCodes.slice(0, 2)) {
      if (fc === tc) continue;
      const res = await queryTrainsPair(fc, tc, apiKey);
      if (res && res.trains.length > 0) {
        bestResult = res;
        break;
      }
      if (!bestResult && res) {
        bestResult = res;
      }
    }
    if (bestResult && bestResult.trains.length > 0) break;
  }

  if (bestResult) {
    // Prefer non-special regular trains first, sorted by shortest duration
    bestResult = {
      ...bestResult,
      trains: [...bestResult.trains].sort((a, b) => {
        if (a.special !== b.special) return a.special ? 1 : -1;
        return (a.durationMin || 9999) - (b.durationMin || 9999);
      }),
    };
    routeTrainsCache.set(cacheKey, {
      data: bestResult,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }

  return bestResult;
}

export function formatRailDuration(duration: string): string {
  const parts = duration.split(':');
  if (parts.length !== 2) return duration;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m)) return duration;
  return `${h}h ${m}m`;
}

export function buildRealTrainTransportQuotes(
  trains: IndianRailTrain[],
  passengers: number
): TransportFareQuote[] {
  if (trains.length === 0) return [];

  const quotes: TransportFareQuote[] = [];
  const preferredOrder = ['SL', '3A', '2A', 'CC', '3E', 'EC', '1A'];

  // Pick up to 3 representative real trains (fastest / Vande Bharat or Shatabdi / Superfast with SL+3A)
  const picked: IndianRailTrain[] = [];
  const premium = trains.find(
    (t) => !t.special && (t.classes.includes('CC') || /vande|shatabdi|tejas|jan shatabdi/i.test(t.fullName + t.name))
  );
  const regular = trains.find((t) => !t.special && t.classes.includes('3A') && t.classes.includes('SL'));
  const fastest = trains[0];

  for (const candidate of [regular, premium, fastest, ...trains]) {
    if (!candidate) continue;
    if (!picked.some((p) => p.number === candidate.number)) {
      picked.push(candidate);
    }
    if (picked.length >= 3) break;
  }

  for (const train of picked) {
    // Pick best representative class fare for this train
    const availableClass = preferredOrder.find(
      (c) => typeof train.fares[c]?.adult === 'number' && (train.fares[c].adult || 0) > 0
    );
    const adultFare = availableClass ? train.fares[availableClass].adult! : null;
    if (!adultFare) continue;

    quotes.push({
      id: `rail-${train.number}-${availableClass}`,
      mode: 'train',
      tier: `Train #${train.number} · ${train.name} (${availableClass})`,
      operator: `${train.fullName} · ${train.from.code} (${train.departure}) → ${train.to.code} (${train.arrival})`,
      duration: formatRailDuration(train.duration),
      farePerPersonINR: adultFare * passengers,
      highlights: `IRCTC ₹${adultFare}/pax (${availableClass}) · Runs: ${
        train.runDays.length === 7 ? 'Daily' : train.runDays.join(', ') || 'Check schedule'
      }`,
    });
  }

  return quotes;
}
