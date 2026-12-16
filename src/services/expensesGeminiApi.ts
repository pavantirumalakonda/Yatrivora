import { RoomShelter, TransportFareQuote } from '../types';

const EXPENSES_GEMINI_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-flash-lite-latest',
];

export interface DestinationHotelPriceTier {
  tier: string;
  category: 'solo' | 'couple' | 'family';
  avgNightlyINR: number;
  priceRangeINR: string;
  examples: string;
}

export interface AccurateRouteExpensesResult {
  quotes: TransportFareQuote[];
  hotelPriceTiers: DestinationHotelPriceTier[];
  routeSummary: string;
}

const routeExpensesCache = new Map<
  string,
  { data: AccurateRouteExpensesResult; expiresAt: number }
>();
const hotelPriceCache = new Map<
  string,
  { data: Record<string, number>; expiresAt: number }
>();
const CACHE_TTL_MS = 15 * 60 * 1000;

export function isExpensesGeminiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GEMINI_EXPENSES_API_KEY?.trim());
}

function getExpensesGeminiKey(): string | null {
  return import.meta.env.VITE_GEMINI_EXPENSES_API_KEY?.trim() || null;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

async function callExpensesGemini(
  prompt: string,
  systemInstruction: string,
  timeoutMs = 15000
): Promise<string | null> {
  const apiKey = getExpensesGeminiKey();
  if (!apiKey) return null;

  const body = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  };

  for (const model of EXPENSES_GEMINI_MODELS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        if (res.status === 429 || res.status === 503 || res.status === 404) {
          continue;
        }
        return null;
      }

      const json = (await res.json()) as GeminiResponse;
      const text = json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim();
      if (text) return text;
    } catch {
      // Fallback to next model
    } finally {
      window.clearTimeout(timer);
    }
  }

  return null;
}

function parseJsonSafe<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

export async function fetchAccurateRouteAndHotelExpenses(params: {
  origin: string;
  destination: string;
  distanceKm: number;
  passengers: number;
}): Promise<AccurateRouteExpensesResult | null> {
  const { origin, destination, distanceKm, passengers } = params;
  if (!isExpensesGeminiConfigured()) return null;

  const cacheKey = `${origin.trim().toLowerCase()}::${destination
    .trim()
    .toLowerCase()}::${distanceKm}::${passengers}`;
  const cached = routeExpensesCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const prompt = `
Provide ACCURATE real-world travel fare estimates in INR (Indian Rupees) for:
- Route: "${origin}" to "${destination}" (approx ${distanceKm} km)
- Travelers: ${passengers} passenger(s)

AND provide accurate nightly hotel price benchmarks in INR at "${destination}".

REQUIREMENTS:
1. Give realistic, accurate IRCTC / railway fares (Sleeper, 3AC/2AC, Vande Bharat / Shatabdi / Chair Car if applicable on this route) with REAL train names that actually operate on or near ${origin} → ${destination} (or state if no direct rail and give nearest railhead).
2. Give realistic bus fares (State Express/AC Seater and Volvo Sleeper) with real regional operators (e.g. KSRTC, MSRTC, APSRTC, RedBus private Volvo).
3. Give realistic Airways fares (Economy and Business/Flex) with real airline names & nearest airports.
4. Give Ships/Ferry/Cruise options ONLY realistically (if coastal/island route like Mumbai-Goa, Kochi-Lakshadweep, Chennai-Andaman give real ferry/cruise prices; if inland route clearly mark "Not applicable for inland route — nearest coastal ferry estimate" or realistic river/lake ferry if applicable).
5. Note: "totalFareINR" MUST be the TOTAL for all ${passengers} passenger(s) combined, and mention the per-person fare in "highlights".
6. Also include 3 accurate nightly hotel price tiers in "${destination}" (Solo / Hostel, Couple Boutique / 3-4 Star, Family Resort / Suite) with real property examples in ${destination}.

Return strictly valid JSON matching:
{
  "routeSummary": "1 concise sentence about best rail/road/air connection between ${origin} and ${destination}",
  "quotes": [
    {
      "id": "train-sl",
      "mode": "train" | "bus" | "airways" | "ships",
      "tier": "e.g. Train · 3AC (Mandovi / Konkan Kanya Express)",
      "operator": "Real railway / bus / airline / cruise operator",
      "duration": "e.g. 9h 45m",
      "totalFareINR": number,
      "highlights": "Per-person rate & real route details"
    }
  ],
  "hotelPriceTiers": [
    {
      "tier": "Budget Solo / Hostel",
      "category": "solo",
      "avgNightlyINR": number,
      "priceRangeINR": "e.g. ₹800 – ₹1,600 / night",
      "examples": "2 real property names in ${destination}"
    },
    {
      "tier": "Mid-Range Couple Hotel",
      "category": "couple",
      "avgNightlyINR": number,
      "priceRangeINR": "e.g. ₹2,500 – ₹4,500 / night",
      "examples": "2 real property names in ${destination}"
    },
    {
      "tier": "Family Resort / 2BR Stay",
      "category": "family",
      "avgNightlyINR": number,
      "priceRangeINR": "e.g. ₹4,500 – ₹8,500 / night",
      "examples": "2 real property names in ${destination}"
    }
  ]
}
Include 8 to 9 quotes covering train (3 tiers), bus (2 tiers), airways (2 tiers), and ships (1-2 tiers).
`.trim();

  const raw = await callExpensesGemini(
    prompt,
    'You are Yatrivora Fare & Expense Oracle. Return strictly valid JSON with accurate, realistic Indian Railways (IRCTC), intercity bus, domestic/international flight, ferry, and hotel tariff pricing in INR.'
  );

  const parsed = parseJsonSafe<{
    routeSummary?: string;
    quotes?: Array<{
      id?: string;
      mode: 'train' | 'bus' | 'airways' | 'ships';
      tier: string;
      operator: string;
      duration: string;
      totalFareINR: number;
      highlights: string;
    }>;
    hotelPriceTiers?: DestinationHotelPriceTier[];
  }>(raw);

  if (!parsed || !Array.isArray(parsed.quotes) || parsed.quotes.length === 0) {
    return null;
  }

  const validModes = new Set(['train', 'bus', 'airways', 'ships']);
  const quotes: TransportFareQuote[] = parsed.quotes
    .filter((q) => validModes.has(q.mode) && q.tier)
    .map((q, idx) => ({
      id: q.id || `${q.mode}-${idx}`,
      mode: q.mode,
      tier: q.tier,
      operator: q.operator || 'Regional Operator',
      duration: q.duration || 'Varies',
      farePerPersonINR: Math.max(50, Math.round(Number(q.totalFareINR) || 500)),
      highlights: q.highlights || '',
    }));

  if (quotes.length === 0) return null;

  const result: AccurateRouteExpensesResult = {
    quotes,
    hotelPriceTiers: Array.isArray(parsed.hotelPriceTiers) ? parsed.hotelPriceTiers : [],
    routeSummary: parsed.routeSummary || `Accurate fares for ${origin} → ${destination}`,
  };

  routeExpensesCache.set(cacheKey, { data: result, expiresAt: Date.now() + CACHE_TTL_MS });
  return result;
}

export async function refineHotelPricesWithGemini(
  destination: string,
  shelters: RoomShelter[]
): Promise<RoomShelter[]> {
  if (!isExpensesGeminiConfigured() || shelters.length === 0) {
    return shelters;
  }

  const cacheKey = `${destination.trim().toLowerCase()}::${shelters
    .map((s) => s.name.toLowerCase())
    .join('|')}`;
  const cached = hotelPriceCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return shelters.map((s) => ({
      ...s,
      pricePerNightINR: cached.data[s.name.toLowerCase()] ?? s.pricePerNightINR,
    }));
  }

  const listText = shelters
    .map((s) => `- "${s.name}" (${s.type}, ${s.category}, area: ${s.area})`)
    .join('\n');

  const prompt = `
Estimate the ACCURATE average standard room rate per night in INR (Indian Rupees) for each of these real accommodations in "${destination}":
${listText}

Return strictly valid JSON mapping exact property name to realistic nightly rate in INR:
{
  "prices": [
    { "name": "exact property name", "pricePerNightINR": number }
  ]
}
`.trim();

  const raw = await callExpensesGemini(
    prompt,
    'You are Yatrivora Hotel Pricing Engine. Return strictly valid JSON with accurate average nightly room tariffs in INR for the listed real hotels, resorts, and hostels.',
    12000
  );

  const parsed = parseJsonSafe<{
    prices?: Array<{ name: string; pricePerNightINR: number }>;
  }>(raw);

  if (!parsed?.prices || !Array.isArray(parsed.prices)) {
    return shelters;
  }

  const priceMap: Record<string, number> = {};
  for (const item of parsed.prices) {
    if (item.name && typeof item.pricePerNightINR === 'number' && item.pricePerNightINR > 200) {
      priceMap[item.name.toLowerCase().trim()] = Math.round(item.pricePerNightINR);
    }
  }

  if (Object.keys(priceMap).length === 0) {
    return shelters;
  }

  hotelPriceCache.set(cacheKey, { data: priceMap, expiresAt: Date.now() + CACHE_TTL_MS });

  return shelters.map((s) => ({
    ...s,
    pricePerNightINR: priceMap[s.name.toLowerCase().trim()] ?? s.pricePerNightINR,
  }));
}
