import { CurrencyCode, GeneratedTrip, RoomBooking, TravelExpense, UserAccount } from '../types';

const KEYS = {
  USERS: 'yatrivora_users_v1',
  SESSION: 'yatrivora_session_v1',
  ACTIVE_TRIP: 'yatrivora_active_trip_v1',
  SAVED_TRIPS: 'yatrivora_saved_trips_v1',
  SEARCH_HISTORY: 'yatrivora_search_history_v1',
  BOOKINGS: 'yatrivora_bookings_v1',
  EXPENSES: 'yatrivora_expenses_v1',
  EXPENSE_BUDGET: 'yatrivora_expense_budget_v1',
  CURRENCY: 'yatrivora_currency_v1',
};

const DEFAULT_SEED_USERS: UserAccount[] = [
  {
    id: 'usr-default-1',
    email: 'traveler@yatrivora.com',
    password: 'yatrivora123',
    provider: 'email',
    name: 'Yatrivora Traveler',
    avatarColor: '#1B6B5F',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'usr-default-2',
    email: 'aarav.sharma@gmail.com',
    password: 'yatrivora123',
    provider: 'google',
    name: 'Aarav Sharma',
    avatarColor: '#E05A47',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'usr-default-3',
    email: 'maya.travels@gmail.com',
    password: 'yatrivora123',
    provider: 'google',
    name: 'Maya Lin',
    avatarColor: '#1B6B5F',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getUsers(): UserAccount[] {
  const existing = safeRead<UserAccount[]>(KEYS.USERS, []);
  const merged = [...existing];
  let changed = false;
  for (const seed of DEFAULT_SEED_USERS) {
    if (!merged.some((u) => u.email.toLowerCase() === seed.email.toLowerCase())) {
      merged.push(seed);
      changed = true;
    }
  }
  if (changed) {
    safeWrite(KEYS.USERS, merged);
  }
  return merged;
}

export function saveUsers(users: UserAccount[]): void {
  safeWrite(KEYS.USERS, users);
}

export function getSessionUser(): UserAccount | null {
  return safeRead<UserAccount | null>(KEYS.SESSION, null);
}

export function setSessionUser(user: UserAccount | null): void {
  if (user) {
    safeWrite(KEYS.SESSION, user);
  } else {
    localStorage.removeItem(KEYS.SESSION);
  }
}

export function getActiveTrip(userId: string): GeneratedTrip | null {
  return safeRead<GeneratedTrip | null>(`${KEYS.ACTIVE_TRIP}_${userId}`, null);
}

export function saveActiveTrip(userId: string, trip: GeneratedTrip | null): void {
  if (trip) {
    safeWrite(`${KEYS.ACTIVE_TRIP}_${userId}`, trip);
  } else {
    localStorage.removeItem(`${KEYS.ACTIVE_TRIP}_${userId}`);
  }
}

export function getSavedTrips(userId: string): GeneratedTrip[] {
  return safeRead<GeneratedTrip[]>(`${KEYS.SAVED_TRIPS}_${userId}`, []);
}

export function saveSavedTrips(userId: string, trips: GeneratedTrip[]): void {
  safeWrite(`${KEYS.SAVED_TRIPS}_${userId}`, trips);
}

export function getSearchHistory(userId: string): GeneratedTrip[] {
  return safeRead<GeneratedTrip[]>(`${KEYS.SEARCH_HISTORY}_${userId}`, []);
}

export function saveSearchHistory(userId: string, trips: GeneratedTrip[]): void {
  safeWrite(`${KEYS.SEARCH_HISTORY}_${userId}`, trips);
}

export function getBookings(userId: string): RoomBooking[] {
  return safeRead<RoomBooking[]>(`${KEYS.BOOKINGS}_${userId}`, []);
}

export function saveBookings(userId: string, bookings: RoomBooking[]): void {
  safeWrite(`${KEYS.BOOKINGS}_${userId}`, bookings);
}

export function getExpenses(userId: string): TravelExpense[] {
  const existing = safeRead<TravelExpense[] | null>(`${KEYS.EXPENSES}_${userId}`, null);
  if (existing !== null) return existing;
  const starter: TravelExpense[] = [
    {
      id: 'exp-seed-1',
      title: 'Vande Bharat / Express Rail Ticket',
      mode: 'train',
      route: 'Home City → Destination Junction',
      amountINR: 1850,
      date: new Date().toISOString().slice(0, 10),
      notes: '3AC / Chair Car pre-booked',
      tripTag: 'Sample Trip',
    },
    {
      id: 'exp-seed-2',
      title: 'Airport / Ferry Port Shuttle',
      mode: 'bus',
      route: 'Terminal → Old Quarter',
      amountINR: 420,
      date: new Date().toISOString().slice(0, 10),
      notes: 'AC Volvo feeder bus',
      tripTag: 'Sample Trip',
    },
  ];
  saveExpenses(userId, starter);
  return starter;
}

export function saveExpenses(userId: string, expenses: TravelExpense[]): void {
  safeWrite(`${KEYS.EXPENSES}_${userId}`, expenses);
}

export function getExpenseBudgetINR(userId: string): number {
  return safeRead<number>(`${KEYS.EXPENSE_BUDGET}_${userId}`, 25000);
}

export function saveExpenseBudgetINR(userId: string, amountINR: number): void {
  safeWrite(`${KEYS.EXPENSE_BUDGET}_${userId}`, amountINR);
}

export function getCurrencyPreference(userId: string): CurrencyCode {
  return safeRead<CurrencyCode>(`${KEYS.CURRENCY}_${userId}`, 'INR');
}

export function saveCurrencyPreference(userId: string, currency: CurrencyCode): void {
  safeWrite(`${KEYS.CURRENCY}_${userId}`, currency);
}
