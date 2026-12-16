import {
  CurrencyCode,
  GeneratedTrip,
  ItineraryDay,
  PlaceToVisit,
  Restaurant,
  RoomBooking,
  RoomShelter,
  TravelExpense,
  TravelerCategory,
  VehicleRental,
} from '../types';
import { formatMoneyFromINR } from '../utils/currency';
import { buildGoogleMapsUrl, LiveDestinationData } from './liveTravelApi';

const GEMINI_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
];

export function isGeminiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_GEMINI_API_KEY?.trim());
}

function getGeminiApiKey(): string | null {
  const key = import.meta.env.VITE_GEMINI_API_KEY?.trim();
  return key || null;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
  };
}

async function callGemini(params: {
  prompt: string;
  systemInstruction?: string;
  jsonMode?: boolean;
  temperature?: number;
  timeoutMs?: number;
}): Promise<string | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const {
    prompt,
    systemInstruction,
    jsonMode = false,
    temperature = 0.4,
    timeoutMs = 18000,
  } = params;

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
    },
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  for (const model of GEMINI_MODELS) {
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
        // Retry next model on 429 / 503 / 404
        if (res.status === 429 || res.status === 503 || res.status === 404) {
          continue;
        }
        return null;
      }

      const data = (await res.json()) as GeminiResponse;
      const text = data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim();

      if (text) return text;
    } catch {
      // Try next fallback model on timeout/network hiccup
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

export interface GeminiTripRaw {
  destinationName: string;
  region: string;
  tagline: string;
  placesToVisit: Array<{
    name: string;
    category: string;
    description: string;
    timings: string;
    entryFeeINR: number;
    rating: number;
    duration: string;
    bestTime: string;
  }>;
  restaurants: Array<{
    name: string;
    cuisine: string;
    specialty: string;
    avgCostForTwoINR: number;
    rating: number;
    area: string;
    dietary: string;
  }>;
  roomShelters: Array<{
    name: string;
    area: string;
    distanceFromCenter: string;
    category: TravelerCategory;
    type: string;
    pricePerNightINR: number;
    rating: number;
    amenities: string[];
    maxGuests: number;
    description: string;
    safetyNote: string;
  }>;
  vehicleRentals: Array<{
    vehicleType: string;
    modelExample: string;
    ratePerDayINR: number;
    capacity: string;
    fuelPolicy: string;
    rentalHub: string;
    idealFor: string;
    depositINR: number;
  }>;
  itinerary: Array<{
    day: number;
    theme: string;
    activities: Array<{
      timeOfDay: 'Morning' | 'Afternoon' | 'Evening';
      title: string;
      description: string;
      estimatedCostINR: number;
      location: string;
    }>;
  }>;
}

export async function generateTripWithGemini(params: {
  destination: string;
  budgetINR: number;
  budgetAmount: number;
  currency: CurrencyCode;
  days: number;
  travelerCategory: TravelerCategory;
  personCount?: number;
  preferences?: string;
  liveContext?: LiveDestinationData | null;
}): Promise<GeneratedTrip | null> {
  const {
    destination,
    budgetINR,
    budgetAmount,
    currency,
    days,
    travelerCategory,
    personCount = travelerCategory === 'solo' ? 1 : travelerCategory === 'couple' ? 2 : 4,
    preferences,
    liveContext,
  } = params;

  const liveFacts = liveContext
    ? `
Verified live map/guide facts for ${liveContext.place.name} (${liveContext.place.regionLabel}):
- Summary: ${liveContext.tagline}
- Real nearby attractions: ${liveContext.attractions
        .slice(0, 8)
        .map((a) => `${a.name} (${a.category}, ${a.timings})`)
        .join('; ') || 'N/A'}
- Real nearby restaurants: ${liveContext.restaurants
        .slice(0, 6)
        .map((r) => `${r.name} (${r.area})`)
        .join('; ') || 'N/A'}
- Real nearby hotels/stays: ${liveContext.shelters
        .slice(0, 6)
        .map((s) => `${s.name} (${s.stayKind}, ${s.area})`)
        .join('; ') || 'N/A'}
- Real transit hubs: ${liveContext.transitHubs
        .slice(0, 5)
        .map((h) => `${h.name} (${h.kind})`)
        .join('; ') || 'N/A'}
`.trim()
    : '';

  const prompt = `
Create an accurate, real-world travel plan for:
- Destination: ${destination}
- Duration: ${days} days
- Total Budget: ₹${budgetINR} INR (approx ${budgetAmount} ${currency})
- Traveler Type: ${travelerCategory}
- Total Persons / Group Size: ${personCount} person(s)
- User Requirements / Interests: ${preferences?.trim() || 'Well-rounded sightseeing, authentic local food, comfortable stays'}

${liveFacts}

STRICT RULES:
1. Only use REAL, ACTUAL places, real restaurants, real hotels/hostels/homestays, and real transit hubs that genuinely exist in or near "${destination}". Never invent fake or generic placeholder names.
2. All prices must be realistic in INR (entryFeeINR, avgCostForTwoINR, pricePerNightINR, ratePerDayINR, depositINR, estimatedCostINR) and fit the user's ₹${budgetINR} INR budget for ${personCount} person(s) and ${travelerCategory} style (e.g., scale itinerary estimatedCostINR and vehicle capacity for ${personCount} people!).
3. Include 5 to 7 real placesToVisit, 4 to 5 real restaurants, 3 to 5 real roomShelters (covering solo, couple, family, and friends/group options, prioritizing ${travelerCategory} first), 3 realistic vehicleRentals (sized appropriately for ${personCount} person(s) using real local transit hubs/areas), and exactly ${days} days in itinerary (each day having Morning, Afternoon, Evening activities referencing those real places, restaurants, and stays).
4. Tailor selections specifically to "${preferences?.trim() || 'classic highlights'}" when specified (e.g., vegetarian restaurants if vegetarian requested, temples/waterfalls/beaches if requested).

Return valid JSON matching this exact schema:
{
  "destinationName": "string",
  "region": "Country · State/Region",
  "tagline": "concise 1-line description",
  "placesToVisit": [
    {
      "name": "string",
      "category": "string",
      "description": "2 concise factual sentences",
      "timings": "e.g. 9:00 AM – 6:00 PM",
      "entryFeeINR": number,
      "rating": number,
      "duration": "e.g. 2 hrs",
      "bestTime": "Morning | Afternoon | Sunset | Evening"
    }
  ],
  "restaurants": [
    {
      "name": "string",
      "cuisine": "string",
      "specialty": "real signature dishes",
      "avgCostForTwoINR": number,
      "rating": number,
      "area": "real neighborhood/road",
      "dietary": "string"
    }
  ],
  "roomShelters": [
    {
      "name": "string",
      "area": "real neighborhood & distance",
      "distanceFromCenter": "string",
      "category": "solo" | "couple" | "family" | "friends",
      "type": "string",
      "pricePerNightINR": number,
      "rating": number,
      "amenities": ["string"],
      "maxGuests": number,
      "description": "string",
      "safetyNote": "string"
    }
  ],
  "vehicleRentals": [
    {
      "vehicleType": "string",
      "modelExample": "string",
      "ratePerDayINR": number,
      "capacity": "string",
      "fuelPolicy": "string",
      "rentalHub": "real area/station",
      "idealFor": "string",
      "depositINR": number
    }
  ],
  "itinerary": [
    {
      "day": 1,
      "theme": "string",
      "activities": [
        {
          "timeOfDay": "Morning" | "Afternoon" | "Evening",
          "title": "string",
          "description": "string",
          "estimatedCostINR": number,
          "location": "string"
        }
      ]
    }
  ]
}
`.trim();

  const raw = await callGemini({
    prompt,
    systemInstruction:
      'You are Yatrivora AI, an expert global travel planner. Respond strictly with valid JSON containing real-world destinations, genuine landmarks, real restaurants, real accommodations, and realistic INR pricing.',
    jsonMode: true,
    temperature: 0.35,
    timeoutMs: 22000,
  });

  const parsed = parseJsonSafe<GeminiTripRaw>(raw);
  if (
    !parsed ||
    !Array.isArray(parsed.placesToVisit) ||
    parsed.placesToVisit.length === 0 ||
    !Array.isArray(parsed.itinerary) ||
    parsed.itinerary.length === 0
  ) {
    return null;
  }

  const destName = parsed.destinationName?.trim() || liveContext?.place.name || destination.trim();
  const wikiUrlMap = new Map<string, string>();
  const attrMetaMap = new Map<string, NonNullable<LiveDestinationData['attractions']>[number]>();
  const restMetaMap = new Map<string, NonNullable<LiveDestinationData['restaurants']>[number]>();
  const stayMetaMap = new Map<string, NonNullable<LiveDestinationData['shelters']>[number]>();
  if (liveContext) {
    for (const a of liveContext.attractions) {
      if (a.infoUrl) wikiUrlMap.set(a.name.toLowerCase(), a.infoUrl);
      attrMetaMap.set(a.name.toLowerCase(), a);
    }
    for (const r of liveContext.restaurants) {
      restMetaMap.set(r.name.toLowerCase(), r);
    }
    for (const s of liveContext.shelters) {
      stayMetaMap.set(s.name.toLowerCase(), s);
    }
  }

  const placesToVisit: PlaceToVisit[] = parsed.placesToVisit.map((p, i) => {
    const meta = attrMetaMap.get(p.name.toLowerCase());
    return {
      id: `gem-place-${i}-${Date.now()}`,
      name: p.name,
      category: p.category || 'Landmark',
      description: p.description,
      timings: p.timings || meta?.timings || 'Daylight Hours',
      entryFeeINR: Math.max(0, Math.round(Number(p.entryFeeINR) || 0)),
      rating: Math.min(5, Math.max(3.5, Number(p.rating) || meta?.rating || 4.6)),
      duration: p.duration || '2 hrs',
      bestTime: p.bestTime || 'Morning',
      lat: meta?.lat,
      lon: meta?.lon,
      formattedAddress: meta?.formattedAddress,
      userRatingCount: meta?.userRatingCount,
      phone: meta?.phone,
      websiteUri: meta?.websiteUri,
      mapsUrl: meta?.mapsUrl || buildGoogleMapsUrl(p.name, destName, meta?.lat, meta?.lon),
      infoUrl: wikiUrlMap.get(p.name.toLowerCase()),
    };
  });

  const restaurants: Restaurant[] = (parsed.restaurants || []).map((r, i) => {
    const meta = restMetaMap.get(r.name.toLowerCase());
    return {
      id: `gem-rest-${i}-${Date.now()}`,
      name: r.name,
      cuisine: r.cuisine || 'Local Dining',
      specialty: r.specialty || 'Regional Specialties',
      avgCostForTwoINR: Math.max(150, Math.round(Number(r.avgCostForTwoINR) || 800)),
      rating: Math.min(5, Math.max(3.5, Number(r.rating) || meta?.rating || 4.5)),
      area: r.area || meta?.area || destName,
      dietary: r.dietary || 'Veg & Non-Veg',
      lat: meta?.lat,
      lon: meta?.lon,
      formattedAddress: meta?.formattedAddress,
      userRatingCount: meta?.userRatingCount,
      phone: meta?.phone,
      websiteUri: meta?.websiteUri,
      mapsUrl: meta?.mapsUrl || buildGoogleMapsUrl(r.name, destName, meta?.lat, meta?.lon),
    };
  });

  const roomShelters: RoomShelter[] = (parsed.roomShelters || [])
    .map((s, i) => {
      const cat: TravelerCategory =
        s.category === 'solo' ||
        s.category === 'couple' ||
        s.category === 'family' ||
        s.category === 'friends'
          ? s.category
          : travelerCategory;
      const meta = stayMetaMap.get(s.name.toLowerCase());
      return {
        id: `gem-shelter-${i}-${Date.now()}`,
        name: s.name,
        destination: destName,
        area: s.area || meta?.area || destName,
        distanceFromCenter: s.distanceFromCenter || meta?.distanceFromCenter || `Near ${destName} center`,
        category: cat,
        type: s.type || 'Verified Stay',
        pricePerNightINR: Math.max(400, Math.round(Number(s.pricePerNightINR) || 2500)),
        rating: Math.min(5, Math.max(3.5, Number(s.rating) || 4.6)),
        amenities: Array.isArray(s.amenities) && s.amenities.length > 0 ? s.amenities : ['Wi-Fi', '24/7 Reception'],
        maxGuests: Math.max(1, Math.round(Number(s.maxGuests) || (cat === 'solo' ? 1 : cat === 'couple' ? 2 : 4))),
        description: s.description || `Comfortable stay in ${destName}.`,
        safetyNote: s.safetyNote || 'Verified property & reception check-in',
        lat: meta?.lat,
        lon: meta?.lon,
        formattedAddress: meta?.formattedAddress,
        userRatingCount: meta?.userRatingCount,
        phone: meta?.phone,
        websiteUri: meta?.websiteUri,
        openingHours: meta?.openingHours,
        mapsUrl: meta?.mapsUrl || buildGoogleMapsUrl(s.name, destName, meta?.lat, meta?.lon),
      };
    })
    .sort((a, b) => {
      if (a.category === travelerCategory && b.category !== travelerCategory) return -1;
      if (b.category === travelerCategory && a.category !== travelerCategory) return 1;
      return 0;
    });

  const vehicleRentals: VehicleRental[] = (parsed.vehicleRentals || []).map((v, i) => ({
    id: `gem-veh-${i}-${Date.now()}`,
    vehicleType: v.vehicleType || 'Local Cab / Rental',
    modelExample: v.modelExample || 'Standard Model',
    ratePerDayINR: Math.max(200, Math.round(Number(v.ratePerDayINR) || 1200)),
    capacity: v.capacity || '2–4 Passengers',
    fuelPolicy: v.fuelPolicy || 'Standard',
    rentalHub: v.rentalHub || `${destName} Center`,
    idealFor: v.idealFor || 'City & sightseeing travel',
    depositINR: Math.max(0, Math.round(Number(v.depositINR) || 0)),
  }));

  const itinerary: ItineraryDay[] = parsed.itinerary.slice(0, days).map((dayObj, idx) => {
    const acts = (dayObj.activities || []).map((a) => ({
      timeOfDay: (['Morning', 'Afternoon', 'Evening'].includes(a.timeOfDay)
        ? a.timeOfDay
        : 'Morning') as 'Morning' | 'Afternoon' | 'Evening',
      title: a.title,
      description: a.description,
      estimatedCostINR: Math.max(0, Math.round(Number(a.estimatedCostINR) || 0)),
      location: a.location || destName,
    }));
    const dayTotalINR = acts.reduce((sum, a) => sum + a.estimatedCostINR, 0);
    return {
      day: Number(dayObj.day) || idx + 1,
      theme: dayObj.theme || `Day ${idx + 1} in ${destName}`,
      activities: acts,
      dayTotalINR,
    };
  });

  const estimatedTotalINR = itinerary.reduce((sum, d) => sum + d.dayTotalINR, 0);

  return {
    id: `trip-${Date.now()}`,
    destination: destName,
    region: parsed.region || liveContext?.place.regionLabel || 'Verified Destination',
    tagline: parsed.tagline || liveContext?.tagline || `Curated real-world itinerary for ${destName}`,
    days,
    budgetAmount,
    currency,
    travelerCategory,
    personCount,
    estimatedTotalINR,
    placesToVisit,
    restaurants,
    roomShelters,
    vehicleRentals,
    itinerary,
    preferences: preferences?.trim() || undefined,
    dataSource: 'live',
    sourceAttribution: liveContext
      ? 'Google Maps + Gemini AI + Live Guides'
      : 'Gemini AI + Google Maps',
    createdAt: new Date().toISOString(),
  };
}

export async function generateSheltersWithGemini(
  destination: string,
  liveContext?: LiveDestinationData | null
): Promise<RoomShelter[] | null> {
  const realHints =
    liveContext?.shelters.slice(0, 6).map((s) => `${s.name} (${s.stayKind}, ${s.area})`).join('; ') || '';

  const prompt = `
List 6 REAL hotels, resorts, homestays, or hostels in "${destination}" (2 for couples, 2 for families, 2 for solo travelers).
${realHints ? `Known real properties nearby: ${realHints}` : ''}
Only return genuine properties that actually exist in ${destination}. Estimate realistic nightly prices in INR.

Return JSON array:
[
  {
    "name": "Real Property Name",
    "area": "Real area/neighborhood & distance",
    "distanceFromCenter": "e.g. 1.2 km from center",
    "category": "couple" | "family" | "solo",
    "type": "e.g. Boutique Resort / Heritage Hotel / Solo Hostel",
    "pricePerNightINR": number,
    "rating": number,
    "amenities": ["Wi-Fi", "Breakfast", ...],
    "maxGuests": number,
    "description": "1 concise factual sentence",
    "safetyNote": "e.g. 24/7 reception & gated property"
  }
]
`.trim();

  const raw = await callGemini({
    prompt,
    systemInstruction:
      'Return strictly a valid JSON array of real-world accommodations with realistic INR nightly rates.',
    jsonMode: true,
    temperature: 0.3,
    timeoutMs: 14000,
  });

  const list = parseJsonSafe<
    Array<{
      name: string;
      area: string;
      distanceFromCenter: string;
      category: TravelerCategory;
      type: string;
      pricePerNightINR: number;
      rating: number;
      amenities: string[];
      maxGuests: number;
      description: string;
      safetyNote: string;
    }>
  >(raw);

  if (!Array.isArray(list) || list.length === 0) return null;

  const stayMetaMap = new Map(
    (liveContext?.shelters || []).map((s) => [s.name.toLowerCase(), s])
  );

  return list.map((s, idx) => {
    const cat: TravelerCategory =
      s.category === 'solo' ||
      s.category === 'couple' ||
      s.category === 'family' ||
      s.category === 'friends'
        ? s.category
        : 'couple';
    const meta = stayMetaMap.get(s.name.toLowerCase());
    return {
      id: `gem-search-shelter-${idx}-${Date.now()}`,
      name: s.name,
      destination: liveContext?.place.name || destination.trim(),
      area: s.area || meta?.area || destination.trim(),
      distanceFromCenter: s.distanceFromCenter || meta?.distanceFromCenter || 'Central location',
      category: cat,
      type: s.type || 'Verified Stay',
      pricePerNightINR: Math.max(400, Math.round(Number(s.pricePerNightINR) || 2500)),
      rating: Math.min(5, Math.max(3.5, Number(s.rating) || 4.6)),
      amenities: Array.isArray(s.amenities) && s.amenities.length > 0 ? s.amenities : ['Wi-Fi', 'Reception'],
      maxGuests: Math.max(1, Math.round(Number(s.maxGuests) || (cat === 'solo' ? 1 : cat === 'couple' ? 2 : 4))),
      description: s.description || `Real stay in ${destination.trim()}.`,
      safetyNote: s.safetyNote || 'Verified property & reception check-in',
      lat: meta?.lat,
      lon: meta?.lon,
      formattedAddress: meta?.formattedAddress,
      userRatingCount: meta?.userRatingCount,
      phone: meta?.phone,
      websiteUri: meta?.websiteUri,
      openingHours: meta?.openingHours,
      mapsUrl: meta?.mapsUrl || buildGoogleMapsUrl(s.name, liveContext?.place.name || destination.trim()),
    };
  });
}

export async function generateChatWithGemini(params: {
  userQuery: string;
  activeTrip: GeneratedTrip | null;
  currency: CurrencyCode;
  bookings: RoomBooking[];
  expenses: TravelExpense[];
  liveSummaryContext?: string;
}): Promise<string | null> {
  const { userQuery, activeTrip, currency, bookings, expenses, liveSummaryContext } = params;

  const totalSpentINR = expenses.reduce((s, e) => s + e.amountINR, 0);
  const contextBlock = [
    `User preferred currency: ${currency}`,
    activeTrip
      ? `Current active trip: ${activeTrip.destination} (${activeTrip.days} days, ${activeTrip.travelerCategory}, est total ${formatMoneyFromINR(
          activeTrip.estimatedTotalINR,
          currency
        )})`
      : 'No active trip generated yet.',
    `Booked shelters: ${bookings.length}`,
    `Logged expenses: ${expenses.length} (total ${formatMoneyFromINR(totalSpentINR, currency)})`,
    liveSummaryContext ? `Live map/route data:\n${liveSummaryContext}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const prompt = `
Context:
${contextBlock}

User Question: "${userQuery}"

Instructions:
- Answer accurately, concretely, and directly based on what the user asked.
- Give real place names, real food spots, real transport options (Train, Bus, Airways, Ships/Ferries where relevant), real practical tips, and realistic cost estimates in ${currency} (converting thoughtfully from INR where 1 USD ≈ ₹84, 1 EUR ≈ ₹91).
- Use concise bullet points and **bold** for key place names.
- Never invent fake places or placeholder names. Keep the reply crisp (under ~180 words unless a multi-day plan was explicitly requested).
`.trim();

  return await callGemini({
    prompt,
    systemInstruction:
      'You are Yatrivora AI, a knowledgeable, truthful travel concierge. Always provide real, accurate details tailored to the user’s exact requirements.',
    jsonMode: false,
    temperature: 0.45,
    timeoutMs: 15000,
  });
}
