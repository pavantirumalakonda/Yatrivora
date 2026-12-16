import { TransportFareQuote } from '../types';

export function estimateTransportFares(params: {
  origin: string;
  destination: string;
  distanceKm: number;
  passengers: number;
}): TransportFareQuote[] {
  const { origin, destination, distanceKm, passengers } = params;
  const km = Math.max(distanceKm, 50);
  const routeLabel = `${origin || 'Origin'} → ${destination || 'Destination'}`;

  // Realistic distance-based fare models (INR per person)
  const trainSleeper = Math.round(140 + km * 0.65);
  const train3AC = Math.round(350 + km * 1.45);
  const trainVandeBharat = Math.round(450 + km * 2.1);

  const busExpress = Math.round(120 + km * 1.1);
  const busVolvoSleeper = Math.round(320 + km * 2.05);

  const flightEconomy = Math.round(2400 + km * 3.6);
  const flightBusiness = Math.round(6800 + km * 8.2);

  const shipDeck = Math.round(650 + km * 1.9);
  const shipCabin = Math.round(2200 + km * 4.4);

  const formatHours = (hours: number) => {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${h}h ${m > 0 ? `${m}m` : ''}`.trim();
  };

  const quotes: TransportFareQuote[] = [
    {
      id: 'train-sl',
      mode: 'train',
      tier: 'Train · Sleeper / 2S',
      operator: `Indian Railways / Regional Express (${routeLabel})`,
      duration: formatHours(km / 58),
      farePerPersonINR: trainSleeper * passengers,
      highlights: `Base ₹${trainSleeper}/person · Most economical rail option`,
    },
    {
      id: 'train-3ac',
      mode: 'train',
      tier: 'Train · 3AC / 2AC Comfort',
      operator: `Superfast / Rajdhani / Duronto`,
      duration: formatHours(km / 72),
      farePerPersonINR: train3AC * passengers,
      highlights: `Base ₹${train3AC}/person · Air-conditioned berths & bedding`,
    },
    {
      id: 'train-vb',
      mode: 'train',
      tier: 'Train · Vande Bharat / Shatabdi Chair',
      operator: `Semi-High-Speed Rail`,
      duration: formatHours(km / 88),
      farePerPersonINR: trainVandeBharat * passengers,
      highlights: `Base ₹${trainVandeBharat}/person · Meals & reclining executive seats`,
    },
    {
      id: 'bus-std',
      mode: 'bus',
      tier: 'Bus · AC Seater / State Express',
      operator: `State RTC / InterCity SmartBus`,
      duration: formatHours(km / 48),
      farePerPersonINR: busExpress * passengers,
      highlights: `Base ₹${busExpress}/person · Frequent departures & flexible drops`,
    },
    {
      id: 'bus-volvo',
      mode: 'bus',
      tier: 'Bus · Volvo Multi-Axle Sleeper',
      operator: `Luxury Overnight Coach`,
      duration: formatHours(km / 54),
      farePerPersonINR: busVolvoSleeper * passengers,
      highlights: `Base ₹${busVolvoSleeper}/person · Full-flat sleeper berth & charging`,
    },
    {
      id: 'air-eco',
      mode: 'airways',
      tier: 'Airways · Economy Saver',
      operator: `IndiGo / Air India / Akasa / Regional Jet`,
      duration: formatHours(Math.max(1.1, km / 720 + 0.45)),
      farePerPersonINR: flightEconomy * passengers,
      highlights: `Base ₹${flightEconomy}/person · Fastest point-to-point transit`,
    },
    {
      id: 'air-biz',
      mode: 'airways',
      tier: 'Airways · Business / Flex',
      operator: `Full-Service Carrier`,
      duration: formatHours(Math.max(1.1, km / 720 + 0.45)),
      farePerPersonINR: flightBusiness * passengers,
      highlights: `Base ₹${flightBusiness}/person · Lounge access & extra baggage`,
    },
    {
      id: 'ship-ferry',
      mode: 'ships',
      tier: 'Ships / Ferry · Coastal Deck Seat',
      operator: `Coastal Passenger Ferry / Catamaran`,
      duration: formatHours(km / 34),
      farePerPersonINR: shipDeck * passengers,
      highlights: `Base ₹${shipDeck}/person · Scenic ocean/river route (where coastal)`,
    },
    {
      id: 'ship-cabin',
      mode: 'ships',
      tier: 'Ships / Cruise · Private Sea Cabin',
      operator: `Cordelia / Island Liner Cruise`,
      duration: formatHours(km / 30),
      farePerPersonINR: shipCabin * passengers,
      highlights: `Base ₹${shipCabin}/person · Meals, ocean balcony & onboard entertainment`,
    },
  ];

  return quotes;
}
