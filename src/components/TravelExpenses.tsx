import React, { useMemo, useState } from 'react';
import {
  Train,
  Bus,
  Plane,
  Ship,
  Wallet,
  ArrowRight,
  BedDouble,
  Navigation,
  Loader2,
  Sparkles,
  Clock,
} from 'lucide-react';
import { CurrencyCode, ExpenseMode, TransportFareQuote } from '../types';
import { estimateTransportFares } from '../data/transportEngine';
import { formatMoneyFromINR } from '../utils/currency';
import { calculateRealRouteDistance } from '../services/liveTravelApi';
import {
  DestinationHotelPriceTier,
  fetchAccurateRouteAndHotelExpenses,
  isExpensesGeminiConfigured,
} from '../services/expensesGeminiApi';
import {
  buildRealTrainTransportQuotes,
  fetchIndianRailTrainsBetween,
  formatRailDuration,
  IndianRailRouteResult,
} from '../services/indianRailApi';

interface TravelExpensesProps {
  currency: CurrencyCode;
}

const MODE_META: Record<
  'train' | 'bus' | 'airways' | 'ships',
  { label: string; badgeClass: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  train: { label: 'Train', badgeClass: 'bg-indigo-50 text-indigo-700', Icon: Train },
  bus: { label: 'Bus', badgeClass: 'bg-amber-50 text-amber-800', Icon: Bus },
  airways: { label: 'Airways', badgeClass: 'bg-sky-50 text-sky-700', Icon: Plane },
  ships: { label: 'Ships / Ferry', badgeClass: 'bg-teal-50 text-teal-700', Icon: Ship },
};

const ROUTE_PRESETS = [
  { label: 'Mumbai → Goa', origin: 'Mumbai', destination: 'Goa', km: 590 },
  { label: 'Delhi → Jaipur', origin: 'Delhi', destination: 'Jaipur', km: 280 },
  { label: 'Delhi → Manali', origin: 'Delhi', destination: 'Manali', km: 540 },
  { label: 'Kochi → Agatti Island', origin: 'Kochi', destination: 'Agatti Island', km: 460 },
];

export const TravelExpenses: React.FC<TravelExpensesProps> = ({ currency }) => {
  // Fare checker inputs (start empty so user enters their own route)
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [distanceKm, setDistanceKm] = useState(0);
  const [passengersInput, setPassengersInput] = useState('');
  const passengers = Math.max(1, Number(passengersInput) || 1);
  const [modeFilter, setModeFilter] = useState<'all' | 'train' | 'bus' | 'airways' | 'ships'>('all');
  const [distanceNote, setDistanceNote] = useState('');
  const [liveQuotes, setLiveQuotes] = useState<TransportFareQuote[] | null>(null);
  const [hotelPriceTiers, setHotelPriceTiers] = useState<DestinationHotelPriceTier[]>([]);
  const [routeSummary, setRouteSummary] = useState('');
  const [railRoute, setRailRoute] = useState<IndianRailRouteResult | null>(null);
  const [showAllTrains, setShowAllTrains] = useState(false);
  const [isFetchingFares, setIsFetchingFares] = useState(false);

  const quotes = useMemo(() => {
    if (!origin.trim() || !destination.trim()) return [];
    const base =
      liveQuotes ||
      estimateTransportFares({
        origin,
        destination,
        distanceKm,
        passengers,
      });

    if (railRoute && railRoute.trains.length > 0) {
      const realTrainQuotes = buildRealTrainTransportQuotes(railRoute.trains, passengers);
      if (realTrainQuotes.length > 0) {
        return [...realTrainQuotes, ...base.filter((q) => q.mode !== 'train')];
      }
    }
    return base;
  }, [liveQuotes, railRoute, origin, destination, distanceKm, passengers]);

  const visibleQuotes = useMemo(
    () => quotes.filter((q) => modeFilter === 'all' || q.mode === modeFilter),
    [quotes, modeFilter]
  );

  const handleFetchAccurateFares = async (
    overrideOrigin?: string,
    overrideDest?: string,
    overrideKm?: number
  ) => {
    const o = (overrideOrigin ?? origin).trim();
    const d = (overrideDest ?? destination).trim();
    if (!o || !d) return;

    setIsFetchingFares(true);
    setDistanceNote('');
    setShowAllTrains(false);
    try {
      const [distRes, railRes] = await Promise.all([
        calculateRealRouteDistance(o, d),
        fetchIndianRailTrainsBetween(o, d),
      ]);

      let kmToUse = overrideKm ?? distanceKm;
      if (distRes) {
        kmToUse = distRes.roadKm;
        setDistanceKm(distRes.roadKm);
        setDistanceNote(
          `Google Maps Route: ${distRes.originPlace.name} → ${distRes.destinationPlace.name} (${distRes.roadKm} km road${
            distRes.durationText ? ` · est. ${distRes.durationText} drive` : ''
          } · ${distRes.airKm} km aerial)`
        );
      } else if (railRes?.trains?.[0]?.distanceKm) {
        kmToUse = railRes.trains[0].distanceKm;
        setDistanceKm(railRes.trains[0].distanceKm);
      }

      setRailRoute(railRes);

      if (isExpensesGeminiConfigured()) {
        const accurate = await fetchAccurateRouteAndHotelExpenses({
          origin: o,
          destination: d,
          distanceKm: kmToUse,
          passengers,
        });
        if (accurate) {
          setLiveQuotes(accurate.quotes);
          setHotelPriceTiers(accurate.hotelPriceTiers);
          setRouteSummary(accurate.routeSummary);
        }
      }
    } finally {
      setIsFetchingFares(false);
    }
  };

  const handleCalculateLiveDistance = async () => {
    await handleFetchAccurateFares();
  };

  return (
    <div className="space-y-8">
      {/* Multi-Modal Transport Fare Checker (Train, Bus, Airways, Ships) & Hotel Rates */}
      <section className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#1B6B5F]">
              Travel Fare Intelligence
            </span>
            <h2 className="font-display text-3xl font-semibold text-[#0F1E1C] mt-1">
              Check Travelling Fares: Train, Bus, Airways & Ships
            </h2>
            <p className="text-sm text-[#0F1E1C]/65 mt-1">
              Compare live train schedules, fares, transit durations, and destination hotel rates across every transport mode.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ROUTE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setOrigin(p.origin);
                  setDestination(p.destination);
                  setDistanceKm(p.km);
                  void handleFetchAccurateFares(p.origin, p.destination, p.km);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0F1E1C] hover:text-white border border-[#0F1E1C]/10 text-xs font-medium transition-colors cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Route Parameters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#FAF8F5] border border-[#0F1E1C]/10 rounded-2xl p-4 mb-6">
          <div>
            <label className="block text-[11px] font-semibold text-[#0F1E1C]/65 mb-1">
              Origin City / Port
            </label>
            <input
              type="text"
              value={origin}
              onChange={(e) => {
                setOrigin(e.target.value);
                setLiveQuotes(null);
                setRailRoute(null);
              }}
              placeholder="City or station code (e.g. SBC, Mumbai)"
              className="w-full px-3 py-2 rounded-xl border border-[#0F1E1C]/15 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B5F]/40"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0F1E1C]/65 mb-1">
              Destination City / Port
            </label>
            <input
              type="text"
              value={destination}
              onChange={(e) => {
                setDestination(e.target.value);
                setLiveQuotes(null);
                setRailRoute(null);
              }}
              placeholder="City or station code (e.g. MAS, Goa)"
              className="w-full px-3 py-2 rounded-xl border border-[#0F1E1C]/15 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B5F]/40"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0F1E1C]/65 mb-1">
              Approx. Distance (km)
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={20}
                max={12000}
                value={distanceKm || ''}
                onChange={(e) => setDistanceKm(Number(e.target.value) || 0)}
                placeholder="km"
                className="w-full px-3 py-2 rounded-xl border border-[#0F1E1C]/15 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#1B6B5F]/40"
              />
              <button
                type="button"
                onClick={handleCalculateLiveDistance}
                disabled={isFetchingFares || !origin.trim() || !destination.trim()}
                className="px-2.5 py-2 rounded-xl bg-[#1B6B5F] hover:bg-[#14544A] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-60"
                title="Calculate real distance & accurate rail/hotel prices"
              >
                {isFetchingFares ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Navigation className="w-3.5 h-3.5" />
                )}
                Live km
              </button>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#0F1E1C]/65 mb-1">
              Travelers & Accurate Lookup
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={1}
                max={20}
                value={passengersInput}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '' || (/^\d+$/.test(val) && Number(val) <= 20)) {
                    setPassengersInput(val);
                    setLiveQuotes(null);
                  }
                }}
                placeholder="1"
                className="w-20 px-3 py-2 rounded-xl border border-[#0F1E1C]/15 bg-white text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#1B6B5F]/40"
              />
              <button
                type="button"
                onClick={() => void handleFetchAccurateFares()}
                disabled={isFetchingFares || !origin.trim() || !destination.trim()}
                className="flex-1 px-3 py-2 rounded-xl bg-[#E05A47] hover:bg-[#C84331] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isFetchingFares ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {isFetchingFares ? 'Checking...' : 'Check Real Fares & Hotels'}
              </button>
            </div>
          </div>
        </div>

        {distanceNote && (
          <p className="text-xs text-[#1B6B5F] font-medium -mt-3 mb-2 px-1">{distanceNote}</p>
        )}
        {routeSummary && (
          <div className="mb-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>
              <strong>Live Rail & Fare Insight:</strong> {routeSummary}
            </span>
          </div>
        )}

        {/* Mode Filter Pills */}
        <div className="flex flex-wrap gap-2 mb-5">
          {(
            [
              { id: 'all', label: 'All Modes', Icon: Wallet },
              { id: 'train', label: 'Train', Icon: Train },
              { id: 'bus', label: 'Bus', Icon: Bus },
              { id: 'airways', label: 'Airways', Icon: Plane },
              { id: 'ships', label: 'Ships / Cruise', Icon: Ship },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setModeFilter(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                modeFilter === id
                  ? 'bg-[#0F1E1C] text-white'
                  : 'bg-[#FAF8F5] text-[#0F1E1C]/75 border border-[#0F1E1C]/10 hover:bg-[#0F1E1C]/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Quote Cards */}
        {visibleQuotes.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF8F5] border border-dashed border-[#0F1E1C]/15 p-8 text-center">
            <Train className="w-8 h-8 text-[#0F1E1C]/30 mx-auto mb-2" />
            <p className="text-sm font-medium text-[#0F1E1C]/70">
              Enter your Origin & Destination cities above (or pick a route preset) to check real Train, Bus, Airways, Ship & Hotel prices.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleQuotes.map((quote) => {
              const meta = MODE_META[quote.mode as Extract<ExpenseMode, 'train' | 'bus' | 'airways' | 'ships'>];
              const Icon = meta.Icon;
              return (
                <div
                  key={quote.id}
                  className="rounded-2xl border border-[#0F1E1C]/10 bg-[#FAF8F5]/70 p-4 flex flex-col justify-between hover:border-[#0F1E1C]/25 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {meta.label}
                      </span>
                      <span className="font-mono-num text-xs text-[#0F1E1C]/65">
                        Est. {quote.duration}
                      </span>
                    </div>

                    <h4 className="font-semibold text-sm text-[#0F1E1C]">{quote.tier}</h4>
                    <p className="text-xs text-[#0F1E1C]/60 mt-0.5 flex items-center gap-1">
                      {origin} <ArrowRight className="w-3 h-3" /> {destination}
                    </p>
                    <p className="text-[11px] text-[#0F1E1C]/70 mt-2">{quote.highlights}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 mt-4 border-t border-[#0F1E1C]/8">
                    <div>
                      <span className="font-mono-num text-lg font-bold text-[#0F1E1C]">
                        {formatMoneyFromINR(quote.farePerPersonINR, currency)}
                      </span>
                      <span className="text-[11px] text-[#0F1E1C]/55">
                        {' '}
                        / {passengers} pax
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-[#0F1E1C]/55 truncate max-w-[140px]">
                      {quote.operator}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Live Indian Railways Trains Between Stations */}
        {railRoute && railRoute.trains.length > 0 && (
          <div className="mt-6 pt-6 border-t border-[#0F1E1C]/10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="font-semibold text-base text-[#0F1E1C] flex items-center gap-2">
                  <Train className="w-4 h-4 text-indigo-600" />
                  Live Trains: {railRoute.from.name} ({railRoute.from.code}) → {railRoute.to.name} ({railRoute.to.code})
                </h3>
                <p className="text-xs text-[#0F1E1C]/60">
                  {railRoute.count} actual trains found · Class-wise fares shown for {passengers} traveler{passengers > 1 ? 's' : ''}.
                </p>
              </div>
              {railRoute.trains.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllTrains((v) => !v)}
                  className="px-3 py-1.5 rounded-xl bg-[#FAF8F5] hover:bg-[#0F1E1C] hover:text-white border border-[#0F1E1C]/12 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {showAllTrains ? 'Show Top 6' : `Show All ${railRoute.trains.length} Trains`}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {(showAllTrains ? railRoute.trains : railRoute.trains.slice(0, 6)).map((train) => {
                const classEntries = Object.entries(train.fares).filter(
                  ([, f]) => typeof f.adult === 'number' && f.adult > 0
                );
                return (
                  <div
                    key={train.number}
                    className="rounded-2xl border border-[#0F1E1C]/10 bg-[#FAF8F5] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="font-mono-num px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[11px] font-bold">
                              #{train.number}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-semibold">
                              {train.category}
                            </span>
                            {train.pantry && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                Pantry
                              </span>
                            )}
                          </div>
                          <h4 className="font-semibold text-sm text-[#0F1E1C] truncate">
                            {train.name}
                          </h4>
                          <p className="text-[11px] text-[#0F1E1C]/60 truncate">
                            {train.fullName}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="font-mono-num text-xs font-semibold text-[#0F1E1C] flex items-center gap-1 justify-end">
                            <Clock className="w-3 h-3 text-[#E05A47]" />
                            {formatRailDuration(train.duration)}
                          </span>
                          <p className="text-[10px] text-[#0F1E1C]/55">
                            {train.distanceKm} km
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs bg-white rounded-xl px-3 py-2 border border-[#0F1E1C]/8">
                        <div>
                          <span className="font-mono-num font-bold text-[#0F1E1C]">
                            {train.departure}
                          </span>{' '}
                          <span className="text-[#0F1E1C]/70 font-medium">
                            {train.from.code}
                          </span>
                          {train.from.platform && (
                            <span className="text-[10px] text-[#0F1E1C]/45">
                              {' '}
                              (PF {train.from.platform})
                            </span>
                          )}
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[#0F1E1C]/40" />
                        <div>
                          <span className="font-mono-num font-bold text-[#0F1E1C]">
                            {train.arrival}
                          </span>{' '}
                          <span className="text-[#0F1E1C]/70 font-medium">
                            {train.to.code}
                          </span>
                          {train.arrivalDayOffset > 0 && (
                            <span className="text-[10px] text-[#E05A47] font-semibold">
                              {' '}
                              +{train.arrivalDayOffset}d
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#0F1E1C]/55">
                          {train.runDays.length === 7 ? 'Daily' : train.runDays.join(', ')}
                        </span>
                      </div>
                    </div>

                    {classEntries.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {classEntries.map(([cls, fare]) => {
                          const totalINR = (fare.adult || 0) * passengers;
                          return (
                            <span
                              key={cls}
                              className="px-2.5 py-1.5 rounded-xl bg-white border border-[#0F1E1C]/12 text-[11px] font-semibold flex items-center gap-1.5"
                            >
                              <span className="font-bold text-indigo-600">{cls}</span>
                              <span className="font-mono-num text-[#0F1E1C]">
                                {formatMoneyFromINR(totalINR, currency)}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Destination Hotel Price Benchmarks */}
        {hotelPriceTiers.length > 0 && (
          <div className="mt-6 pt-6 border-t border-[#0F1E1C]/10">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-semibold text-base text-[#0F1E1C] flex items-center gap-2">
                  <BedDouble className="w-4 h-4 text-[#E05A47]" />
                  Accurate Hotel Nightly Rates in {destination}
                </h3>
                <p className="text-xs text-[#0F1E1C]/60">
                  Estimated nightly hotel tariffs for {destination}.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {hotelPriceTiers.map((tier) => (
                <div
                  key={tier.tier}
                  className="rounded-2xl border border-[#0F1E1C]/10 bg-[#FAF8F5] p-4 flex flex-col justify-between"
                >
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#1B6B5F]/10 text-[#1B6B5F] text-[10px] font-bold uppercase mb-1.5">
                      {tier.category}
                    </span>
                    <h4 className="font-semibold text-sm text-[#0F1E1C]">{tier.tier}</h4>
                    <p className="text-[11px] text-[#0F1E1C]/60 mt-1">{tier.examples}</p>
                    <p className="text-[11px] text-[#0F1E1C]/70 mt-1 font-medium">
                      Range: {tier.priceRangeINR}
                    </p>
                  </div>
                  <div className="pt-3 mt-3 border-t border-[#0F1E1C]/8">
                    <span className="font-mono-num text-base font-bold text-[#0F1E1C]">
                      {formatMoneyFromINR(tier.avgNightlyINR, currency)}
                    </span>
                    <span className="text-[11px] text-[#0F1E1C]/55"> / night</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
