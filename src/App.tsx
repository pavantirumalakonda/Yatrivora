import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import {
  Compass,
  BedDouble,
  Train,
  LogOut,
  Sparkles,
  Bookmark,
  Cloud,
} from 'lucide-react';
import {
  CurrencyCode,
  GeneratedTrip,
  RoomBooking,
  TravelExpense,
  UserAccount,
} from './types';
import { SplashScreen } from './components/SplashScreen';
import {
  getBookings,
  getCurrencyPreference,
  getExpenses,
  getSavedTrips,
  getSearchHistory,
  saveBookings,
  saveCurrencyPreference,
  saveExpenses,
  saveSavedTrips,
  saveSearchHistory,
  setSessionUser,
} from './utils/storage';
import {
  firebaseCheckGoogleRedirect,
  firebaseLogout,
  initializeFirebaseServices,
  isFirebaseConfigured,
  loadWorkspaceFromFirestore,
  onFirebaseAuthChange,
  saveWorkspaceToFirestore,
  trackFirebaseEvent,
} from './lib/firebase';

const AuthPages = lazy(() =>
  import('./components/AuthPages').then((m) => ({ default: m.AuthPages }))
);
const TripPlanner = lazy(() =>
  import('./components/TripPlanner').then((m) => ({ default: m.TripPlanner }))
);
const ShelterBooking = lazy(() =>
  import('./components/ShelterBooking').then((m) => ({ default: m.ShelterBooking }))
);
const TravelExpenses = lazy(() =>
  import('./components/TravelExpenses').then((m) => ({ default: m.TravelExpenses }))
);
const AIChatbot = lazy(() =>
  import('./components/AIChatbot').then((m) => ({ default: m.AIChatbot }))
);
const ProfileModal = lazy(() =>
  import('./components/ProfileModal').then((m) => ({ default: m.ProfileModal }))
);

const SectionFallback = () => (
  <div className="rounded-3xl bg-white border border-[#0F1E1C]/10 p-10 flex items-center justify-center">
    <div className="flex items-center gap-2.5 text-sm font-medium text-[#0F1E1C]/65">
      <div className="w-4 h-4 rounded-full border-2 border-[#E05A47] border-t-transparent animate-spin" />
      Loading workspace...
    </div>
  </div>
);

type AppPhase = 'splash' | 'auth' | 'app';
type MainTab = 'planner' | 'shelters' | 'expenses';

export function App() {
  const [phase, setPhase] = useState<AppPhase>('splash');
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('planner');
  const [currency, setCurrency] = useState<CurrencyCode>('INR');

  // User-scoped state
  const [activeTrip, setActiveTrip] = useState<GeneratedTrip | null>(null);
  const [savedTrips, setSavedTrips] = useState<GeneratedTrip[]>([]);
  const [searchHistory, setSearchHistory] = useState<GeneratedTrip[]>([]);
  const [bookings, setBookings] = useState<RoomBooking[]>([]);
  const [expenses, setExpenses] = useState<TravelExpense[]>([]);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const firebaseActive = isFirebaseConfigured();

  const syncToCloud = useCallback(
    async (uid: string, payload: Parameters<typeof saveWorkspaceToFirestore>[1]) => {
      if (!isFirebaseConfigured()) return;
      setIsSyncingCloud(true);
      await saveWorkspaceToFirestore(uid, payload);
      setIsSyncingCloud(false);
    },
    []
  );

  const loadUserWorkspace = useCallback(async (user: UserAccount) => {
    const localTrips = getSavedTrips(user.id);
    const localHistory = getSearchHistory(user.id);
    const localBookings = getBookings(user.id);
    const localExpenses = getExpenses(user.id);
    const localCurrency = getCurrencyPreference(user.id);

    setSavedTrips(localTrips);
    setSearchHistory(localHistory);
    setBookings(localBookings);
    setExpenses(localExpenses);
    setCurrency(localCurrency);

    if (isFirebaseConfigured()) {
      setIsSyncingCloud(true);
      const cloud = await loadWorkspaceFromFirestore(user.id);
      if (cloud) {
        let needsInitialSeed = false;

        if (Array.isArray(cloud.savedTrips)) {
          setSavedTrips(cloud.savedTrips);
          saveSavedTrips(user.id, cloud.savedTrips);
        } else {
          needsInitialSeed = true;
        }
        if (Array.isArray(cloud.searchHistory)) {
          setSearchHistory(cloud.searchHistory);
          saveSearchHistory(user.id, cloud.searchHistory);
        } else {
          needsInitialSeed = true;
        }
        if (Array.isArray(cloud.bookings)) {
          setBookings(cloud.bookings);
          saveBookings(user.id, cloud.bookings);
        } else {
          needsInitialSeed = true;
        }
        if (Array.isArray(cloud.expenses)) {
          setExpenses(cloud.expenses);
          saveExpenses(user.id, cloud.expenses);
        } else {
          needsInitialSeed = true;
        }
        if (cloud.currency) {
          setCurrency(cloud.currency);
          saveCurrencyPreference(user.id, cloud.currency);
        }

        if (needsInitialSeed) {
          await saveWorkspaceToFirestore(user.id, {
            savedTrips: Array.isArray(cloud.savedTrips) ? cloud.savedTrips : localTrips,
            searchHistory: Array.isArray(cloud.searchHistory) ? cloud.searchHistory : localHistory,
            bookings: Array.isArray(cloud.bookings) ? cloud.bookings : localBookings,
            expenses: Array.isArray(cloud.expenses) ? cloud.expenses : localExpenses,
            currency: cloud.currency || localCurrency,
          });
        }
      } else {
        // First time user document creation in Firestore
        await saveWorkspaceToFirestore(user.id, {
          savedTrips: localTrips,
          searchHistory: localHistory,
          bookings: localBookings,
          expenses: localExpenses,
          currency: localCurrency,
        });
      }
      setIsSyncingCloud(false);
    }
  }, []);

  // After splash screen -> redirect to Sign In page (unless user is already authenticated via OAuth redirect).
  const handleSplashComplete = useCallback(() => {
    setPhase((prev) => (prev === 'app' ? 'app' : 'auth'));
  }, []);

  // Initialize Firebase services, handle Google OAuth redirect return & stay synced with Firebase Auth state
  useEffect(() => {
    initializeFirebaseServices();

    void firebaseCheckGoogleRedirect().then((redirectUser) => {
      if (redirectUser) {
        setSessionUser(redirectUser);
        setCurrentUser(redirectUser);
        setActiveTrip(null);
        setActiveTab('planner');
        void loadUserWorkspace(redirectUser);
        setPhase('app');
      }
    });

    const unsubscribe = onFirebaseAuthChange((fbAccount) => {
      if (fbAccount) {
        setSessionUser(fbAccount);
        setCurrentUser(fbAccount);
        void loadUserWorkspace(fbAccount);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [loadUserWorkspace]);

  const handleAuthSuccess = (user: UserAccount) => {
    setSessionUser(user);
    setCurrentUser(user);
    setActiveTrip(null);
    setActiveTab('planner');
    void loadUserWorkspace(user);
    setPhase('app');
  };

  const handleSignOut = async () => {
    await firebaseLogout();
    setSessionUser(null);
    setCurrentUser(null);
    setActiveTrip(null);
    setSavedTrips([]);
    setSearchHistory([]);
    setBookings([]);
    setExpenses([]);
    setProfileOpen(false);
    setPhase('auth');
  };

  const handleTripGenerated = (trip: GeneratedTrip) => {
    setActiveTrip(trip);
    if (currentUser) {
      const nextHistory = [trip, ...searchHistory.filter((h) => h.id !== trip.id)].slice(0, 25);
      setSearchHistory(nextHistory);
      saveSearchHistory(currentUser.id, nextHistory);
      void syncToCloud(currentUser.id, { activeTrip: trip, searchHistory: nextHistory });
    }
    void trackFirebaseEvent('generate_trip', {
      destination: trip.destination,
      days: trip.days,
      category: trip.travelerCategory,
    });
  };

  const handleOpenExistingTrip = (trip: GeneratedTrip) => {
    setActiveTrip(trip);
    setActiveTab('planner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteHistoryItem = (tripId: string) => {
    if (!currentUser) return;
    const next = searchHistory.filter((h) => h.id !== tripId);
    setSearchHistory(next);
    saveSearchHistory(currentUser.id, next);
    void syncToCloud(currentUser.id, { searchHistory: next });
  };

  const handleClearHistory = () => {
    if (!currentUser) return;
    setSearchHistory([]);
    saveSearchHistory(currentUser.id, []);
    void syncToCloud(currentUser.id, { searchHistory: [] });
  };

  const handleUserUpdated = (updated: UserAccount) => {
    setCurrentUser(updated);
    setSessionUser(updated);
  };

  const handleCurrencyChange = (nextCurrency: CurrencyCode) => {
    setCurrency(nextCurrency);
    if (currentUser) {
      saveCurrencyPreference(currentUser.id, nextCurrency);
      void syncToCloud(currentUser.id, { currency: nextCurrency });
    }
  };

  const handleSaveTrip = (trip: GeneratedTrip) => {
    if (!currentUser) return;
    if (savedTrips.some((t) => t.id === trip.id)) return;
    const next = [trip, ...savedTrips];
    setSavedTrips(next);
    saveSavedTrips(currentUser.id, next);
    void syncToCloud(currentUser.id, { savedTrips: next });
    void trackFirebaseEvent('save_trip', { destination: trip.destination });
  };

  const handleDeleteSavedTrip = (tripId: string) => {
    if (!currentUser) return;
    const next = savedTrips.filter((t) => t.id !== tripId);
    setSavedTrips(next);
    saveSavedTrips(currentUser.id, next);
    void syncToCloud(currentUser.id, { savedTrips: next });
  };

  const handleCancelBooking = (bookingId: string) => {
    if (!currentUser) return;
    const next = bookings.map((b) =>
      b.id === bookingId ? { ...b, status: 'Cancelled' as const } : b
    );
    setBookings(next);
    saveBookings(currentUser.id, next);
    void syncToCloud(currentUser.id, { bookings: next });
  };

  if (phase === 'splash') {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  if (phase === 'auth' || !currentUser) {
    return (
      <Suspense fallback={<SplashScreen onComplete={handleSplashComplete} />}>
        <AuthPages onAuthSuccess={handleAuthSuccess} />
      </Suspense>
    );
  }

  const confirmedBookingsCount = bookings.filter((b) => b.status === 'Confirmed').length;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0F1E1C] pb-24">
      {/* Top Header Navigation */}
      <header className="sticky top-0 z-30 bg-[#FAF8F5]/90 backdrop-blur-md border-b border-[#0F1E1C]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#E05A47] to-[#C84331] flex items-center justify-center shadow-sm">
              <Compass className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-display text-xl font-semibold tracking-tight text-[#0F1E1C]">
                Yatrivora
              </span>
              <span className="hidden sm:inline-block ml-2 text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#1B6B5F]/10 text-[#1B6B5F] font-semibold">
                AI Planner
              </span>
            </div>
          </div>

          {/* Main Navigation Tabs (Desktop) */}
          <nav className="hidden md:flex items-center gap-1.5 bg-white p-1.5 rounded-2xl border border-[#0F1E1C]/10 shadow-2xs">
            <button
              onClick={() => setActiveTab('planner')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'planner'
                  ? 'bg-[#0F1E1C] text-white'
                  : 'text-[#0F1E1C]/70 hover:text-[#0F1E1C] hover:bg-[#FAF8F5]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              AI Trip Planner
              {savedTrips.length > 0 && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-[#E05A47] text-white text-[10px]">
                  {savedTrips.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('shelters')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'shelters'
                  ? 'bg-[#0F1E1C] text-white'
                  : 'text-[#0F1E1C]/70 hover:text-[#0F1E1C] hover:bg-[#FAF8F5]'
              }`}
            >
              <BedDouble className="w-3.5 h-3.5" />
              Room Shelters
              {confirmedBookingsCount > 0 && (
                <span className="ml-1 px-1.5 py-0.2 rounded-full bg-[#1B6B5F] text-white text-[10px]">
                  {confirmedBookingsCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('expenses')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'expenses'
                  ? 'bg-[#0F1E1C] text-white'
                  : 'text-[#0F1E1C]/70 hover:text-[#0F1E1C] hover:bg-[#FAF8F5]'
              }`}
            >
              <Train className="w-3.5 h-3.5" />
              Expenses & Transport
            </button>
          </nav>

          {/* Right Controls: Cloud Sync + Currency + User + Sign Out */}
          <div className="flex items-center gap-2.5">
            {firebaseActive && (
              <span
                className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                  isSyncingCloud
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
                title="Your trips, bookings & expenses are synced to your account"
              >
                <Cloud className="w-3.5 h-3.5" />
                {isSyncingCloud ? 'Syncing...' : 'Cloud Sync'}
              </span>
            )}

            <select
              value={currency}
              onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
              aria-label="Currency selector"
              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#0F1E1C]/12 text-xs font-semibold text-[#0F1E1C] focus:outline-none cursor-pointer"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-xl bg-white border border-[#0F1E1C]/12 hover:border-[#0F1E1C]/30 hover:bg-[#FAF8F5] transition-colors cursor-pointer"
              title="Open Profile, Password, History & Saved Trips"
              aria-label="Open Profile"
            >
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {currentUser.name[0]?.toUpperCase() || 'Y'}
              </div>
              <div className="hidden sm:block text-left max-w-[115px]">
                <p className="text-xs font-semibold text-[#0F1E1C] truncate">
                  {currentUser.name}
                </p>
                <p className="text-[10px] text-[#1B6B5F] font-semibold truncate">
                  Profile
                </p>
              </div>
            </button>

            <button
              onClick={handleSignOut}
              className="p-2 rounded-xl bg-white border border-[#0F1E1C]/12 text-[#0F1E1C]/70 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="md:hidden flex border-t border-[#0F1E1C]/8 bg-white px-2 py-1.5 gap-1">
          <button
            onClick={() => setActiveTab('planner')}
            className={`flex-1 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'planner' ? 'bg-[#0F1E1C] text-white' : 'text-[#0F1E1C]/70'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Planner
          </button>
          <button
            onClick={() => setActiveTab('shelters')}
            className={`flex-1 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'shelters' ? 'bg-[#0F1E1C] text-white' : 'text-[#0F1E1C]/70'
            }`}
          >
            <BedDouble className="w-3.5 h-3.5" />
            Shelters
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`flex-1 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
              activeTab === 'expenses' ? 'bg-[#0F1E1C] text-white' : 'text-[#0F1E1C]/70'
            }`}
          >
            <Train className="w-3.5 h-3.5" />
            Fares & Costs
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Suspense fallback={<SectionFallback />}>
          {activeTab === 'planner' && (
            <TripPlanner
              currency={currency}
              activeTrip={activeTrip}
              savedTrips={savedTrips}
              onTripGenerated={handleTripGenerated}
              onSaveTrip={handleSaveTrip}
              onDeleteSavedTrip={handleDeleteSavedTrip}
            />
          )}

          {activeTab === 'shelters' && (
            <ShelterBooking
              currency={currency}
              activeTrip={activeTrip}
              bookings={bookings}
              preselectedShelter={null}
              onClearPreselected={() => {}}
              onCancelBooking={handleCancelBooking}
            />
          )}

          {activeTab === 'expenses' && (
            <TravelExpenses currency={currency} />
          )}
        </Suspense>
      </main>

      {/* Persistent AI Travel Chatbot */}
      <Suspense fallback={null}>
        <AIChatbot
          activeTrip={activeTrip}
          currency={currency}
          bookings={bookings}
          expenses={expenses}
        />
      </Suspense>
      {/* Profile Modal: Name, Change Password, History & Saved */}
      {profileOpen && (
        <Suspense fallback={null}>
          <ProfileModal
            isOpen={profileOpen}
            user={currentUser}
            currency={currency}
            searchHistory={searchHistory}
            savedTrips={savedTrips}
            onClose={() => setProfileOpen(false)}
            onUserUpdated={handleUserUpdated}
            onOpenTrip={handleOpenExistingTrip}
            onDeleteHistoryItem={handleDeleteHistoryItem}
            onClearHistory={handleClearHistory}
            onDeleteSavedTrip={handleDeleteSavedTrip}
            onSignOut={() => {
              setProfileOpen(false);
              void handleSignOut();
            }}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
