export type CurrencyCode = 'INR' | 'USD' | 'EUR';

export type TravelerCategory = 'solo' | 'couple' | 'family' | 'friends';

export type AuthScreenMode = 'splash' | 'signin' | 'signup' | 'forgot';

export interface UserAccount {
  id: string;
  email: string;
  password?: string;
  provider: 'email' | 'google';
  name: string;
  avatarColor: string;
  createdAt: string;
}

export interface PlaceToVisit {
  id: string;
  name: string;
  category: string;
  description: string;
  timings: string;
  entryFeeINR: number;
  rating: number;
  duration: string;
  bestTime: string;
  lat?: number;
  lon?: number;
  formattedAddress?: string;
  userRatingCount?: number;
  phone?: string;
  websiteUri?: string;
  mapsUrl?: string;
  infoUrl?: string;
}

export interface Restaurant {
  id: string;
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
  mapsUrl?: string;
}

export interface RoomShelter {
  id: string;
  name: string;
  destination: string;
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
  lat?: number;
  lon?: number;
  formattedAddress?: string;
  userRatingCount?: number;
  phone?: string;
  websiteUri?: string;
  openingHours?: string;
  mapsUrl?: string;
}

export interface VehicleRental {
  id: string;
  vehicleType: string;
  modelExample: string;
  ratePerDayINR: number;
  capacity: string;
  fuelPolicy: string;
  rentalHub: string;
  idealFor: string;
  depositINR: number;
}

export interface DayActivity {
  timeOfDay: 'Morning' | 'Afternoon' | 'Evening';
  title: string;
  description: string;
  estimatedCostINR: number;
  location: string;
}

export interface ItineraryDay {
  day: number;
  theme: string;
  activities: DayActivity[];
  dayTotalINR: number;
}

export interface GeneratedTrip {
  id: string;
  destination: string;
  region: string;
  tagline: string;
  days: number;
  budgetAmount: number;
  currency: CurrencyCode;
  travelerCategory: TravelerCategory;
  personCount?: number;
  estimatedTotalINR: number;
  placesToVisit: PlaceToVisit[];
  restaurants: Restaurant[];
  roomShelters: RoomShelter[];
  vehicleRentals: VehicleRental[];
  itinerary: ItineraryDay[];
  preferences?: string;
  dataSource?: 'live' | 'offline';
  sourceAttribution?: string;
  createdAt: string;
}

export interface RoomBooking {
  id: string;
  shelterId: string;
  shelterName: string;
  destination: string;
  area: string;
  category: TravelerCategory;
  checkIn: string;
  checkOut: string;
  nights: number;
  guests: number;
  pricePerNightINR: number;
  totalINR: number;
  status: 'Confirmed' | 'Cancelled';
  bookedAt: string;
}

export type ExpenseMode =
  | 'train'
  | 'bus'
  | 'airways'
  | 'ships'
  | 'cab'
  | 'stay'
  | 'food'
  | 'vehicle'
  | 'other';

export interface TravelExpense {
  id: string;
  title: string;
  mode: ExpenseMode;
  route: string;
  amountINR: number;
  date: string;
  notes: string;
  tripTag: string;
}

export interface TransportFareQuote {
  id: string;
  mode: 'train' | 'bus' | 'airways' | 'ships';
  tier: string;
  operator: string;
  duration: string;
  farePerPersonINR: number;
  highlights: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}
