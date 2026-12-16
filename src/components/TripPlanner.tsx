import React, { useState } from 'react';
import {
  Sparkles,
  MapPin,
  Wallet,
  Calendar,
  Users,
  UsersRound,
  User,
  Heart,
  Bookmark,
  BookmarkCheck,
  Utensils,
  BedDouble,
  Car,
  Compass,
  Clock,
  Star,
  ChevronRight,
  Trash2,
  Globe,
  ExternalLink,
  SlidersHorizontal,
  Eye,
} from 'lucide-react';
import {
  CurrencyCode,
  GeneratedTrip,
  TravelerCategory,
} from '../types';
import { POPULAR_DESTINATIONS, generateCompleteTripAsync } from '../data/tripEngine';
import { formatMoneyFromINR, getCurrencySymbol } from '../utils/currency';
import { PlaceLocationModal, PlaceLocationTarget } from './PlaceLocationModal';

interface TripPlannerProps {
  currency: CurrencyCode;
  activeTrip: GeneratedTrip | null;
  savedTrips: GeneratedTrip[];
  onTripGenerated: (trip: GeneratedTrip) => void;
  onSaveTrip: (trip: GeneratedTrip) => void;
  onDeleteSavedTrip: (tripId: string) => void;
}

type PlannerSubTab = 'itinerary' | 'places' | 'restaurants' | 'shelters' | 'vehicles';

export const TripPlanner: React.FC<TripPlannerProps> = ({
  currency,
  activeTrip,
  savedTrips,
  onTripGenerated,
  onSaveTrip,
  onDeleteSavedTrip,
}) => {
  const [destination, setDestination] = useState('');
  const [budgetAmount, setBudgetAmount] = useState<number>(0);
  const [days, setDays] = useState<number>(3);
  const [travelerCategory, setTravelerCategory] = useState<TravelerCategory>('couple');
  const [personCountInput, setPersonCountInput] = useState<string>('2');
  const personCount = Math.max(1, Number(personCountInput) || 1);
  const [preferences, setPreferences] = useState<string>('');
  const [activeSubTab, setActiveSubTab] = useState<PlannerSubTab>('itinerary');
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [locationViewer, setLocationViewer] = useState<PlaceLocationTarget | null>(null);

  const symbol = getCurrencySymbol(currency);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim() || budgetAmount < 100) {
      setGenError('Please enter a destination and a budget (at least 100).');
      return;
    }
    setGenError('');
    setIsGenerating(true);
    try {
      const trip = await generateCompleteTripAsync({
        destination: destination.trim(),
        budgetAmount: Math.max(budgetAmount, 100),
        currency,
        days,
        travelerCategory,
        personCount,
        preferences: preferences.trim(),
      });
      onTripGenerated(trip);
      setActiveSubTab('itinerary');
    } catch (err) {
      setGenError(
        (err as Error)?.message ||
          'Unable to fetch live details for that place. Please check your connection and try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const REQUIREMENT_CHIPS = ['Nature', 'Heritage', 'Beaches', 'Temples', 'Food', 'Adventure', 'Vegetarian'];

  const toggleRequirementChip = (chip: string) => {
    const current = preferences
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = current.some((c) => c.toLowerCase() === chip.toLowerCase());
    const next = exists
      ? current.filter((c) => c.toLowerCase() !== chip.toLowerCase())
      : [...current, chip];
    setPreferences(next.join(', '));
  };

  const isCurrentSaved = activeTrip
    ? savedTrips.some((t) => t.id === activeTrip.id)
    : false;

  const quickBudgets =
    currency === 'INR'
      ? [10000, 25000, 50000, 100000]
      : [300, 750, 1500, 3000];

  return (
    <div className="space-y-8">
      {/* AI Trip Generator Form Card */}
      <section className="rounded-3xl bg-[#0F1E1C] text-[#FAF8F5] p-6 sm:p-8 relative overflow-hidden shadow-xl">
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[#E05A47]/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-20 left-10 w-64 h-64 rounded-full bg-[#1B6B5F]/30 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#F4C983] text-xs font-semibold uppercase tracking-wider mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                Yatrivora AI Trip Architect
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                Pick a destination & budget — get your complete trip
              </h2>
            </div>
          </div>

          <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
            {/* Destination Input */}
            <div className="lg:col-span-4 bg-white/8 border border-white/12 rounded-2xl p-4">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-white/75 mb-2">
                <MapPin className="w-3.5 h-3.5 text-[#E05A47]" />
                Destination
              </label>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Enter destination (city, hill station, island...)"
                className="w-full bg-white/10 border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-[#E05A47]"
                required
              />
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {POPULAR_DESTINATIONS.map((d) => (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => setDestination(d.name)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      destination.toLowerCase() === d.name.toLowerCase()
                        ? 'bg-[#E05A47] text-white'
                        : 'bg-white/10 text-white/75 hover:bg-white/20'
                    }`}
                  >
                    {d.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Budget Input */}
            <div className="lg:col-span-3 bg-white/8 border border-white/12 rounded-2xl p-4">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-white/75 mb-2">
                <Wallet className="w-3.5 h-3.5 text-[#F4C983]" />
                Total Budget ({currency})
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-white/70">
                  {symbol}
                </span>
                <input
                  type="number"
                  min={100}
                  value={budgetAmount || ''}
                  onChange={(e) => setBudgetAmount(Number(e.target.value) || 0)}
                  placeholder="Enter budget"
                  className="w-full bg-white/10 border border-white/15 rounded-xl pl-8 pr-3 py-2.5 text-sm font-mono-num text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-[#F4C983]"
                  required
                />
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2.5">
                {quickBudgets.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setBudgetAmount(amt)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono-num transition-colors cursor-pointer ${
                      budgetAmount === amt
                        ? 'bg-[#F4C983] text-[#0F1E1C] font-semibold'
                        : 'bg-white/10 text-white/75 hover:bg-white/20'
                    }`}
                  >
                    {symbol}
                    {amt.toLocaleString('en-IN')}
                  </button>
                ))}
              </div>
            </div>

            {/* Days + Persons + Traveler Category */}
            <div className="lg:col-span-3 bg-white/8 border border-white/12 rounded-2xl p-4 flex flex-col justify-between gap-2.5">
              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-white/75 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#4CC3B1]" />
                    Trip Duration
                  </span>
                  <span className="font-mono-num text-[#F4C983]">{days} Days</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  className="w-full accent-[#E05A47] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-white/75 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#F4C983]" />
                  Person Count
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={personCountInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '' || (/^\d+$/.test(val) && Number(val) <= 30)) {
                      setPersonCountInput(val);
                    }
                  }}
                  placeholder="1"
                  className="w-20 bg-white/10 border border-white/15 rounded-xl px-2.5 py-1 text-xs font-mono-num text-white text-center placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-[#F4C983]"
                />
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-white/70 mb-1.5">
                  Traveler Type (for Shelters & Pace)
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'solo', label: 'Solo', Icon: User, defaultPersons: '1' },
                      { id: 'couple', label: 'Couple', Icon: Heart, defaultPersons: '2' },
                      { id: 'family', label: 'Family', Icon: Users, defaultPersons: '4' },
                      { id: 'friends', label: 'Friends', Icon: UsersRound, defaultPersons: '4' },
                    ] as const
                  ).map(({ id, label, Icon, defaultPersons }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setTravelerCategory(id);
                        setPersonCountInput(defaultPersons);
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                        travelerCategory === id
                          ? 'bg-[#E05A47] text-white'
                          : 'bg-white/10 text-white/75 hover:bg-white/20'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="lg:col-span-2 flex items-stretch">
              <button
                type="submit"
                disabled={isGenerating}
                className="w-full rounded-2xl bg-gradient-to-br from-[#E05A47] to-[#C84331] hover:brightness-110 text-white font-semibold text-sm p-4 flex flex-col items-center justify-center gap-1.5 shadow-lg shadow-[#E05A47]/25 transition-all cursor-pointer disabled:opacity-70"
              >
                <Sparkles className={`w-5 h-5 ${isGenerating ? 'animate-spin' : ''}`} />
                <span>{isGenerating ? 'Fetching Live...' : 'Generate Trip'}</span>
              </button>
            </div>

            {/* Requirements / Interests Row */}
            <div className="md:col-span-2 lg:col-span-12 bg-white/8 border border-white/12 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#4CC3B1]" />
                <span className="text-xs font-semibold text-white/80">Requirements:</span>
              </div>
              <input
                type="text"
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder="Optional: e.g., waterfalls, veg food, quiet stays, museums, nightlife..."
                className="flex-1 bg-white/10 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-[#4CC3B1]"
              />
              <div className="flex flex-wrap gap-1.5">
                {REQUIREMENT_CHIPS.map((chip) => {
                  const active = preferences.toLowerCase().includes(chip.toLowerCase());
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => toggleRequirementChip(chip)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#4CC3B1] text-[#0F1E1C] font-semibold'
                          : 'bg-white/10 text-white/75 hover:bg-white/20'
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            </div>
          </form>

          {genError && (
            <div className="mt-4 rounded-2xl bg-red-500/20 border border-red-400/40 px-4 py-3 text-xs text-red-100">
              {genError}
            </div>
          )}
        </div>
      </section>

      {/* Generated Trip Output */}
      {activeTrip && (
        <section className="space-y-6">
          {/* Trip Summary Banner */}
          <div className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-[#1B6B5F]/10 text-[#1B6B5F] text-xs font-semibold">
                  {activeTrip.region}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E05A47]/10 text-[#C84331] text-xs font-semibold capitalize">
                  {activeTrip.travelerCategory} Plan · {activeTrip.days} Days
                  {activeTrip.personCount
                    ? ` · ${activeTrip.personCount} ${activeTrip.personCount === 1 ? 'Person' : 'Persons'}`
                    : ''}
                </span>
              </div>
              <h3 className="font-display text-3xl font-semibold text-[#0F1E1C]">
                {activeTrip.destination} Complete Trip
              </h3>
              <p className="text-sm text-[#0F1E1C]/65 mt-1">{activeTrip.tagline}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="px-4 py-3 rounded-2xl bg-[#FAF8F5] border border-[#0F1E1C]/10">
                <p className="text-[11px] uppercase tracking-wider text-[#0F1E1C]/55 font-semibold">
                  Estimated Trip Cost
                </p>
                <p className="font-mono-num text-xl font-bold text-[#0F1E1C]">
                  {formatMoneyFromINR(activeTrip.estimatedTotalINR, currency)}
                </p>
              </div>

              <button
                onClick={() => onSaveTrip(activeTrip)}
                disabled={isCurrentSaved}
                className={`px-5 py-3.5 rounded-2xl font-semibold text-sm flex items-center gap-2 transition-all cursor-pointer ${
                  isCurrentSaved
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-[#0F1E1C] hover:bg-[#19302D] text-white shadow-md'
                }`}
              >
                {isCurrentSaved ? (
                  <>
                    <BookmarkCheck className="w-4 h-4" />
                    Saved for Later
                  </>
                ) : (
                  <>
                    <Bookmark className="w-4 h-4" />
                    Save Trip for Later
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Sub-navigation Tabs for Trip Details */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'itinerary', label: `Day-by-Day Itinerary (${activeTrip.days}d)`, Icon: Calendar },
                { id: 'places', label: `Places to Visit (${activeTrip.placesToVisit.length})`, Icon: Compass },
                { id: 'restaurants', label: `Restaurants (${activeTrip.restaurants.length})`, Icon: Utensils },
                { id: 'shelters', label: `Rooms & Shelters (${activeTrip.roomShelters.length})`, Icon: BedDouble },
                { id: 'vehicles', label: `Vehicle Rent Details (${activeTrip.vehicleRentals.length})`, Icon: Car },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setActiveSubTab(id)}
                className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                  activeSubTab === id
                    ? 'bg-[#E05A47] text-white shadow-md shadow-[#E05A47]/20'
                    : 'bg-white text-[#0F1E1C]/75 border border-[#0F1E1C]/10 hover:bg-[#FAF8F5]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          {/* Tab Panels */}
          {activeSubTab === 'itinerary' && (
            <div className="space-y-4">
              {activeTrip.itinerary.map((dayPlan) => (
                <div
                  key={dayPlan.day}
                  className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-5 sm:p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-[#0F1E1C]/8">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-xl bg-[#0F1E1C] text-white font-mono-num font-bold text-sm flex items-center justify-center">
                        D{dayPlan.day}
                      </span>
                      <div>
                        <h4 className="font-semibold text-base text-[#0F1E1C]">
                          Day {dayPlan.day}: {dayPlan.theme}
                        </h4>
                      </div>
                    </div>
                    <span className="font-mono-num text-xs font-semibold px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#0F1E1C]/10 text-[#0F1E1C]">
                      Est. {formatMoneyFromINR(dayPlan.dayTotalINR, currency)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {dayPlan.activities.map((act) => (
                      <div
                        key={act.timeOfDay}
                        className="rounded-2xl bg-[#FAF8F5] border border-[#0F1E1C]/8 p-4 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#E05A47]">
                              {act.timeOfDay}
                            </span>
                            <span className="font-mono-num text-xs font-semibold text-[#1B6B5F]">
                              {formatMoneyFromINR(act.estimatedCostINR, currency)}
                            </span>
                          </div>
                          <h5 className="font-semibold text-sm text-[#0F1E1C] mb-1.5">
                            {act.title}
                          </h5>
                          <p className="text-xs text-[#0F1E1C]/70 leading-relaxed">
                            {act.description}
                          </p>
                        </div>
                        <p className="text-[11px] text-[#0F1E1C]/50 mt-3 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {act.location}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSubTab === 'places' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {activeTrip.placesToVisit.map((place) => (
                <div
                  key={place.id}
                  className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#1B6B5F]/10 text-[#1B6B5F] text-[11px] font-semibold">
                        {place.category}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {place.rating}
                      </span>
                    </div>
                    <h4 className="font-semibold text-lg text-[#0F1E1C] mb-1.5">
                      {place.name}
                    </h4>
                    <p className="text-xs sm:text-sm text-[#0F1E1C]/70 leading-relaxed mb-4">
                      {place.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#0F1E1C]/8 text-xs">
                    <div>
                      <span className="block text-[10px] text-[#0F1E1C]/50 uppercase">Timings</span>
                      <span className="font-medium text-[#0F1E1C]">{place.timings}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#0F1E1C]/50 uppercase">Best Time</span>
                      <span className="font-medium text-[#0F1E1C]">{place.bestTime}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[#0F1E1C]/50 uppercase">Entry Fee</span>
                      <span className="font-mono-num font-semibold text-[#1B6B5F]">
                        {place.entryFeeINR === 0
                          ? 'Free'
                          : formatMoneyFromINR(place.entryFeeINR, currency)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-[#0F1E1C]/6 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() =>
                        setLocationViewer({
                          name: place.name,
                          subtitle: place.category,
                          city: activeTrip.destination,
                          description: place.description,
                          lat: place.lat,
                          lon: place.lon,
                          formattedAddress: place.formattedAddress,
                          rating: place.rating,
                          userRatingCount: place.userRatingCount,
                          phone: place.phone,
                          websiteUri: place.websiteUri,
                          openingHours: place.timings,
                          priceLabel:
                            place.entryFeeINR === 0
                              ? 'Free Entry'
                              : `Entry ${formatMoneyFromINR(place.entryFeeINR, currency)}`,
                          mapsUrl: place.mapsUrl,
                          infoUrl: place.infoUrl,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F1E1C] hover:bg-[#E05A47] text-white transition-colors cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      See Location
                    </button>
                    <div className="flex items-center gap-3">
                      {place.mapsUrl && (
                        <a
                          href={place.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#1B6B5F] hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Google Maps
                        </a>
                      )}
                      {place.infoUrl && (
                        <a
                          href={place.infoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#E05A47] hover:underline"
                        >
                          <Globe className="w-3 h-3" />
                          Wikipedia
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSubTab === 'restaurants' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeTrip.restaurants.map((rest) => (
                <div
                  key={rest.id}
                  className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E05A47]/10 text-[#C84331] text-[11px] font-semibold">
                        {rest.cuisine}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {rest.rating}
                      </span>
                    </div>
                    <h4 className="font-semibold text-lg text-[#0F1E1C]">{rest.name}</h4>
                    <p className="text-xs text-[#0F1E1C]/55 flex items-center gap-1 mt-0.5 mb-3">
                      <MapPin className="w-3 h-3" /> {rest.area}
                    </p>
                    <p className="text-xs text-[#0F1E1C]/75 bg-[#FAF8F5] rounded-xl p-3 border border-[#0F1E1C]/8">
                      <strong className="text-[#0F1E1C]">Must try:</strong> {rest.specialty}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 mt-4 border-t border-[#0F1E1C]/8 text-xs">
                    <span className="text-[#0F1E1C]/60 truncate mr-2">{rest.dietary}</span>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono-num font-semibold text-[#0F1E1C]">
                        ~{formatMoneyFromINR(rest.avgCostForTwoINR, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setLocationViewer({
                            name: rest.name,
                            subtitle: rest.cuisine,
                            city: activeTrip.destination,
                            area: rest.area,
                            description: `Must try: ${rest.specialty}. Dietary: ${rest.dietary}`,
                            lat: rest.lat,
                            lon: rest.lon,
                            formattedAddress: rest.formattedAddress,
                            rating: rest.rating,
                            userRatingCount: rest.userRatingCount,
                            phone: rest.phone,
                            websiteUri: rest.websiteUri,
                            priceLabel: `~${formatMoneyFromINR(rest.avgCostForTwoINR, currency)} for 2`,
                            mapsUrl: rest.mapsUrl,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F1E1C] hover:bg-[#E05A47] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        See
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSubTab === 'shelters' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeTrip.roomShelters.map((shelter) => (
                <div
                  key={shelter.id}
                  className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                          shelter.category === 'couple'
                            ? 'bg-rose-50 text-rose-700'
                            : shelter.category === 'family'
                            ? 'bg-emerald-50 text-emerald-700'
                            : shelter.category === 'friends'
                            ? 'bg-violet-50 text-violet-700'
                            : 'bg-sky-50 text-sky-700'
                        }`}
                      >
                        {shelter.category === 'solo' ? 'Solo Person' : shelter.category}
                      </span>
                      <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {shelter.rating}
                      </span>
                    </div>

                    <h4 className="font-semibold text-lg text-[#0F1E1C]">{shelter.name}</h4>
                    <p className="text-xs font-medium text-[#1B6B5F] mt-0.5">{shelter.type}</p>
                    <p className="text-xs text-[#0F1E1C]/60 mt-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {shelter.area}
                    </p>
                    <p className="text-xs text-[#0F1E1C]/75 mt-3 leading-relaxed">
                      {shelter.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {shelter.amenities.map((a) => (
                        <span
                          key={a}
                          className="px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#0F1E1C]/8 text-[11px] text-[#0F1E1C]/75"
                        >
                          {a}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#0F1E1C]/8 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono-num text-lg font-bold text-[#0F1E1C]">
                        {formatMoneyFromINR(shelter.pricePerNightINR, currency)}
                      </span>
                      <span className="text-xs text-[#0F1E1C]/55"> / night</span>
                      {shelter.mapsUrl && (
                        <a
                          href={shelter.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-[11px] font-semibold text-[#1B6B5F] hover:underline mt-0.5"
                        >
                          View on Google Maps ↗
                        </a>
                      )}
                    </div>
                    <button
                      onClick={() =>
                        setLocationViewer({
                          name: shelter.name,
                          subtitle: `${
                            shelter.category === 'solo'
                              ? 'Solo Person Stay'
                              : shelter.category === 'couple'
                              ? 'Couples Stay'
                              : shelter.category === 'friends'
                              ? 'Friends Group Stay'
                              : 'Family Stay'
                          } · ${shelter.type}`,
                          city: shelter.destination,
                          area: shelter.area,
                          description: shelter.description,
                          lat: shelter.lat,
                          lon: shelter.lon,
                          formattedAddress: shelter.formattedAddress,
                          rating: shelter.rating,
                          userRatingCount: shelter.userRatingCount,
                          phone: shelter.phone,
                          websiteUri: shelter.websiteUri,
                          openingHours: shelter.openingHours,
                          priceLabel: `${formatMoneyFromINR(shelter.pricePerNightINR, currency)} / night`,
                          safetyNote: shelter.safetyNote,
                          amenities: shelter.amenities,
                          mapsUrl: shelter.mapsUrl,
                        })
                      }
                      className="px-4 py-2 rounded-xl bg-[#0F1E1C] hover:bg-[#E05A47] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      See
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSubTab === 'vehicles' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {activeTrip.vehicleRentals.map((veh) => (
                <div
                  key={veh.id}
                  className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#0F1E1C]/8 text-[#0F1E1C] text-[11px] font-semibold">
                        {veh.capacity}
                      </span>
                      <span className="font-mono-num text-sm font-bold text-[#E05A47]">
                        {formatMoneyFromINR(veh.ratePerDayINR, currency)}/day
                      </span>
                    </div>
                    <h4 className="font-semibold text-lg text-[#0F1E1C]">{veh.vehicleType}</h4>
                    <p className="text-xs font-medium text-[#1B6B5F] mt-0.5">{veh.modelExample}</p>
                    <p className="text-xs text-[#0F1E1C]/70 mt-3 leading-relaxed">
                      {veh.idealFor}
                    </p>
                  </div>

                  <div className="space-y-1.5 pt-3 mt-4 border-t border-[#0F1E1C]/8 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#0F1E1C]/55">Pickup Hub</span>
                      <span className="font-medium text-[#0F1E1C] text-right">{veh.rentalHub}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#0F1E1C]/55">Fuel / Plan</span>
                      <span className="font-medium text-[#0F1E1C] text-right">{veh.fuelPolicy}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#0F1E1C]/55">Refundable Deposit</span>
                      <span className="font-mono-num font-semibold text-[#0F1E1C]">
                        {veh.depositINR === 0
                          ? 'Zero Deposit'
                          : formatMoneyFromINR(veh.depositINR, currency)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Saved Trips Quick Library */}
      {savedTrips.length > 0 && (
        <section className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-xl font-semibold text-[#0F1E1C]">
                Saved Trips for Later ({savedTrips.length})
              </h3>
              <p className="text-xs text-[#0F1E1C]/60">
                Click any saved itinerary to load it back into the planner.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedTrips.map((trip) => (
              <div
                key={trip.id}
                className="rounded-2xl border border-[#0F1E1C]/10 bg-[#FAF8F5] p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-base text-[#0F1E1C]">
                      {trip.destination}
                    </h4>
                    <button
                      onClick={() => onDeleteSavedTrip(trip.id)}
                      className="p-1.5 rounded-lg text-[#0F1E1C]/40 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                      title="Remove saved trip"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#0F1E1C]/60 capitalize mt-0.5 flex items-center gap-2">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {trip.days} Days
                    </span>
                    · <span>{trip.travelerCategory}</span>
                    {trip.personCount ? <span>· {trip.personCount} pax</span> : null}
                  </p>
                </div>

                <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#0F1E1C]/8">
                  <span className="font-mono-num text-sm font-bold text-[#1B6B5F]">
                    {formatMoneyFromINR(trip.estimatedTotalINR, currency)}
                  </span>
                  <button
                    onClick={() => {
                      onTripGenerated(trip);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[#E05A47] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    Open Plan <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      {/* Google Maps Place Location Viewer Modal */}
      <PlaceLocationModal
        target={locationViewer}
        onClose={() => setLocationViewer(null)}
      />
    </div>
  );
};
