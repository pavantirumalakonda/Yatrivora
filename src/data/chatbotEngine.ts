import { CurrencyCode, GeneratedTrip, RoomBooking, TravelExpense } from '../types';
import { formatMoneyFromINR } from '../utils/currency';
import {
  calculateRealRouteDistance,
  fetchLiveDestinationData,
} from '../services/liveTravelApi';
import {
  generateChatWithGemini,
  isGeminiConfigured,
} from '../services/geminiApi';
import { estimateTransportFares } from './transportEngine';

export interface ChatbotContext {
  activeTrip: GeneratedTrip | null;
  currency: CurrencyCode;
  bookingsCount: number;
  bookings: RoomBooking[];
  expenses: TravelExpense[];
}

function extractRouteFromQuery(query: string): { origin: string; destination: string } | null {
  const m = query.match(
    /(?:from\s+)([a-zA-Z\s]{2,30}?)\s+to\s+([a-zA-Z\s]{2,30}?)(?:[?.!,]|$|\s+by|\s+via|\s+fare|\s+cost|\s+distance)/i
  );
  if (m && m[1] && m[2]) {
    return { origin: m[1].trim(), destination: m[2].trim() };
  }
  return null;
}

function extractPlaceFromQuery(query: string): string | null {
  const patterns = [
    /(?:in|to|at|about|visit|explore|for|near)\s+([A-Z][a-zA-Z\s-]{2,30}|[a-z]{3,25}(?:\s+[a-z]{3,20})?)(?:[?.!,]|$|\s+(?:for|with|under|by|food|hotel|stay|place|trip|budget))/i,
    /^([a-zA-Z\s-]{3,28})\s+(?:places|hotels|stays|restaurants|food|trip|itinerary|tourism|attractions)/i,
  ];

  const stopWords = new Set([
    'my', 'your', 'the', 'budget', 'trip', 'plan', 'food', 'hotel', 'hotels',
    'shelter', 'shelters', 'stay', 'stays', 'room', 'rooms', 'train', 'bus',
    'airways', 'ships', 'ferry', 'vehicle', 'car', 'bike', 'couple', 'family',
    'solo', 'me', 'later', 'expenses', 'fare', 'fares', 'nearby', 'cost',
  ]);

  for (const regex of patterns) {
    const match = query.match(regex);
    if (match?.[1]) {
      const candidate = match[1].trim();
      const words = candidate.toLowerCase().split(/\s+/);
      if (words.some((w) => !stopWords.has(w)) && !stopWords.has(candidate.toLowerCase())) {
        return candidate;
      }
    }
  }
  return null;
}

export async function generateLiveAIResponse(
  query: string,
  ctx: ChatbotContext
): Promise<string> {
  const q = query.toLowerCase().trim();
  const trip = ctx.activeTrip;

  // 1. Live Route Distance & Multi-Modal Fare Check ("from Mumbai to Goa")
  let liveSummaryContext = '';
  const routeMatch = extractRouteFromQuery(query);
  if (routeMatch) {
    const dist = await calculateRealRouteDistance(routeMatch.origin, routeMatch.destination);
    if (dist) {
      const quotes = estimateTransportFares({
        origin: dist.originPlace.name,
        destination: dist.destinationPlace.name,
        distanceKm: dist.roadKm,
        passengers: 1,
      });
      const train = quotes.find((x) => x.id === 'train-3ac');
      const bus = quotes.find((x) => x.id === 'bus-volvo');
      const flight = quotes.find((x) => x.id === 'air-eco');
      const ship = quotes.find((x) => x.id === 'ship-ferry');

      liveSummaryContext = `Route ${dist.originPlace.name} (${dist.originPlace.regionLabel}) -> ${dist.destinationPlace.name} (${dist.destinationPlace.regionLabel}): ~${dist.roadKm} km road/rail, ${dist.airKm} km aerial. Estimated fares (1 pax): Train 3AC ₹${train?.farePerPersonINR}, Volvo Bus ₹${bus?.farePerPersonINR}, Flight Economy ₹${flight?.farePerPersonINR}, Coastal Ship/Ferry ₹${ship?.farePerPersonINR}.`;

      if (isGeminiConfigured()) {
        const gemReply = await generateChatWithGemini({
          userQuery: query,
          activeTrip: trip,
          currency: ctx.currency,
          bookings: ctx.bookings,
          expenses: ctx.expenses,
          liveSummaryContext,
        });
        if (gemReply) return gemReply;
      }

      return `Live route details for **${dist.originPlace.name} → ${dist.destinationPlace.name}**:\n• **Estimated Distance**: ~${dist.roadKm} km by road/rail (${dist.airKm} km aerial)\n• **Train (3AC)**: ~${formatMoneyFromINR(train?.farePerPersonINR || 0, ctx.currency)} (${train?.duration})\n• **Bus (Volvo Sleeper)**: ~${formatMoneyFromINR(bus?.farePerPersonINR || 0, ctx.currency)} (${bus?.duration})\n• **Airways (Economy)**: ~${formatMoneyFromINR(flight?.farePerPersonINR || 0, ctx.currency)} (${flight?.duration})\n• **Ships / Ferry (if coastal)**: ~${formatMoneyFromINR(ship?.farePerPersonINR || 0, ctx.currency)}\n\nOpen the **Expenses & Transport** tab to customize passengers and log fares directly!`;
    }
  }

  // 2. Check if user asked about a specific destination (or different from activeTrip)
  const mentionedPlace = extractPlaceFromQuery(query);
  const needsLivePlaceFetch =
    mentionedPlace &&
    (!trip || !trip.destination.toLowerCase().includes(mentionedPlace.toLowerCase()));

  const livePlaceData =
    needsLivePlaceFetch && mentionedPlace
      ? await fetchLiveDestinationData(mentionedPlace, query)
      : null;

  if (livePlaceData) {
    liveSummaryContext = `Place: ${livePlaceData.place.name} (${livePlaceData.place.regionLabel}). Summary: ${livePlaceData.tagline}. Attractions: ${livePlaceData.attractions
      .slice(0, 6)
      .map((a) => a.name)
      .join(', ')}. Restaurants: ${livePlaceData.restaurants
      .slice(0, 5)
      .map((r) => r.name)
      .join(', ')}. Stays: ${livePlaceData.shelters
      .slice(0, 5)
      .map((s) => s.name)
      .join(', ')}.`;
  }

  // 3. Use Gemini AI for accurate, requirement-tailored responses to any query
  if (isGeminiConfigured()) {
    const gemReply = await generateChatWithGemini({
      userQuery: query,
      activeTrip: trip,
      currency: ctx.currency,
      bookings: ctx.bookings,
      expenses: ctx.expenses,
      liveSummaryContext: liveSummaryContext || undefined,
    });
    if (gemReply) return gemReply;
  }

  if (livePlaceData) {
    const live = livePlaceData;
      if (q.includes('food') || q.includes('eat') || q.includes('restaurant') || q.includes('cafe')) {
        if (live.restaurants.length > 0) {
          const list = live.restaurants
            .slice(0, 5)
            .map(
              (r) =>
                `• **${r.name}** (${r.cuisine} · ${r.area}) — ~${formatMoneyFromINR(r.avgCostForTwoINR, ctx.currency)} for 2 · [Maps](${r.mapsUrl})`
            )
            .join('\n');
          return `Live restaurants & cafes in **${live.place.name}** (${live.place.regionLabel}):\n${list}`;
        }
      }

      if (
        q.includes('hotel') ||
        q.includes('stay') ||
        q.includes('shelter') ||
        q.includes('room') ||
        q.includes('couple') ||
        q.includes('family') ||
        q.includes('solo')
      ) {
        if (live.shelters.length > 0) {
          const list = live.shelters
            .slice(0, 5)
            .map((s) => `• **${s.name}** (${s.stayKind.replace('_', ' ')} · ${s.area}) · [Maps](${s.mapsUrl})`)
            .join('\n');
          return `Live stays & shelters found in **${live.place.name}** (${live.place.regionLabel}):\n${list}\n\nGenerate a trip for **${live.place.name}** or search it in **Room Shelters** to reserve!`;
        }
      }

      if (q.includes('train') || q.includes('bus') || q.includes('airport') || q.includes('flight') || q.includes('station')) {
        if (live.transitHubs.length > 0) {
          const hubs = live.transitHubs
            .slice(0, 6)
            .map((h) => `• **${h.name}** (${h.kind.toUpperCase()}) · [Maps](${h.mapsUrl})`)
            .join('\n');
          return `Transit hubs & stations around **${live.place.name}**:\n${hubs}`;
        }
      }

      const topPlaces = live.attractions
        .slice(0, 5)
        .map((a) => `• **${a.name}** (${a.category}) — ${a.description.slice(0, 95)}... · [Maps](${a.mapsUrl})`)
        .join('\n');
      const topFood = live.restaurants
        .slice(0, 2)
        .map((r) => `**${r.name}** (${r.cuisine})`)
        .join(', ');

      return `**${live.place.name}** (${live.place.regionLabel})\n${live.tagline}\n\n**Top Live Places to Visit:**\n${topPlaces || '• Explore local center & landmarks'}${topFood ? `\n\n**Dining Highlights:** ${topFood}` : ''}${live.wikiUrl ? `\n\n[Read more on Wikipedia](${live.wikiUrl})` : ''}`;
  }

  // 3. Active trip / context-aware answers
  if (q.includes('budget') || q.includes('cost') || q.includes('cheap') || q.includes('save money')) {
    if (trip) {
      const est = formatMoneyFromINR(trip.estimatedTotalINR, ctx.currency);
      return `For your ${trip.days}-day **${trip.destination}** trip (${trip.travelerCategory}), the estimated total is **${est}**. To trim 20–30% off costs:\n• Swap private cabs for ${trip.vehicleRentals[0]?.vehicleType || 'local scooters/transit'} (${formatMoneyFromINR(trip.vehicleRentals[0]?.ratePerDayINR || 500, ctx.currency)}/day).\n• Book Train 3AC or overnight Volvo sleepers instead of last-minute flights.\n• Eat lunch at **${trip.restaurants[0]?.name || 'local eateries'}** (~${formatMoneyFromINR(trip.restaurants[0]?.avgCostForTwoINR || 800, ctx.currency)} for two).`;
    }
    return 'Pick any destination & budget in the **AI Trip Planner** to pull live prices, stays, and transport options tailored to your budget!';
  }

  if (q.includes('room') || q.includes('shelter') || q.includes('hotel') || q.includes('stay') || q.includes('couple') || q.includes('family') || q.includes('solo')) {
    if (trip && trip.roomShelters.length > 0) {
      const lines = trip.roomShelters
        .slice(0, 5)
        .map(
          (s) =>
            `• **${s.name}** (${s.category.toUpperCase()} · ${s.area}) — ${formatMoneyFromINR(s.pricePerNightINR, ctx.currency)}/night${s.mapsUrl ? ` · [Maps](${s.mapsUrl})` : ''}`
        )
        .join('\n');
      return `Top stays in **${trip.destination}**:\n${lines}\n\nReserve any stay in the **Room Shelters** tab!`;
    }
    return 'Ask me like *"hotels in Ooty"* or *"stays in Munnar"*, or search directly in the **Room Shelters** tab to pull live stays!';
  }

  if (q.includes('train') || q.includes('bus') || q.includes('flight') || q.includes('air') || q.includes('ship') || q.includes('ferry') || q.includes('expense') || q.includes('fare')) {
    const totalSpent = ctx.expenses.reduce((s, e) => s + e.amountINR, 0);
    return `You can check live route distances and compare **Train, Bus, Airways, and Ships** fares in **Expenses & Transport** — or ask me directly like *"from Delhi to Jaipur"*!\n\nRight now you have **${ctx.expenses.length} logged expense(s)** totaling **${formatMoneyFromINR(totalSpent, ctx.currency)}**.`;
  }

  if (q.includes('food') || q.includes('eat') || q.includes('restaurant')) {
    if (trip && trip.restaurants.length > 0) {
      const restList = trip.restaurants
        .slice(0, 5)
        .map(
          (r) =>
            `• **${r.name}** (${r.cuisine}, ${r.area}) — ~${formatMoneyFromINR(r.avgCostForTwoINR, ctx.currency)} for two${r.mapsUrl ? ` · [Maps](${r.mapsUrl})` : ''}`
        )
        .join('\n');
      return `Restaurants in **${trip.destination}**:\n${restList}`;
    }
    return 'Ask me about any city (e.g., *"restaurants in Kochi"* or *"food in Jaipur"*) and I will fetch real restaurants from live map data!';
  }

  if (q.includes('vehicle') || q.includes('rent') || q.includes('bike') || q.includes('scooter') || q.includes('car')) {
    if (trip && trip.vehicleRentals.length > 0) {
      const vList = trip.vehicleRentals
        .map((v) => `• **${v.vehicleType}** (${v.modelExample}) — ${formatMoneyFromINR(v.ratePerDayINR, ctx.currency)}/day · Hub: ${v.rentalHub}`)
        .join('\n');
      return `Vehicle rental options in **${trip.destination}**:\n${vList}`;
    }
    return 'Generate a trip for any destination to see local rental options anchored to its real transit hubs!';
  }

  if (q.includes('itinerary') || q.includes('plan') || q.includes('places') || q.includes('visit')) {
    if (trip) {
      const places = trip.placesToVisit
        .slice(0, 6)
        .map((p) => `• **${p.name}** (${p.bestTime})${p.mapsUrl ? ` · [Maps](${p.mapsUrl})` : ''}`)
        .join('\n');
      return `Your **${trip.destination}** (${trip.days}-day) itinerary covers:\n${places}`;
    }
    return 'Ask me *"places to visit in <any city>"* or use the **AI Trip Planner** to fetch real attractions, restaurants, and stays!';
  }

  if (q.includes('hello') || q.includes('hi') || q.includes('hey')) {
    return `Namaste & welcome to **Yatrivora**! Ask me about **any city or route** in the world — e.g.:\n• *"Places to visit in Ooty"*\n• *"Restaurants in Udaipur"*\n• *"Hotels in Tokyo"*\n• *"Distance and fares from Hyderabad to Tirupati"*`;
  }

  return trip
    ? `Quick summary for **${trip.destination}** (${trip.days} days, ${trip.travelerCategory}):\n• **Top Stay**: ${trip.roomShelters[0]?.name} (${formatMoneyFromINR(trip.roomShelters[0]?.pricePerNightINR || 3000, ctx.currency)}/night)\n• **Must-Visit**: ${trip.placesToVisit[0]?.name}\n• **Dining**: ${trip.restaurants[0]?.name || 'Local eateries'}\n\nAsk me about any other place too (e.g. *"places in Munnar"* or *"from Delhi to Manali"*).`
    : `Ask me about **any place or route**! Try *"places to visit in Coorg"*, *"restaurants in Rishikesh"*, or *"from Mumbai to Goa"*.`;
}
