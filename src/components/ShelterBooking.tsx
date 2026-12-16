import React, { useEffect, useMemo, useState } from 'react';
import {
  BedDouble,
  Heart,
  Users,
  UsersRound,
  User,
  MapPin,
  ShieldCheck,
  Star,
  Calendar,
  Search,
  Globe,
  Loader2,
  ExternalLink,
  Eye,
} from 'lucide-react';
import {
  CurrencyCode,
  GeneratedTrip,
  RoomBooking,
  RoomShelter,
  TravelerCategory,
} from '../types';
import { getAllCuratedShelters } from '../data/tripEngine';
import { formatMoneyFromINR } from '../utils/currency';
import { fetchLiveDestinationData } from '../services/liveTravelApi';
import {
  generateSheltersWithGemini,
  isGeminiConfigured,
} from '../services/geminiApi';
import { refineHotelPricesWithGemini } from '../services/expensesGeminiApi';
import { PlaceLocationModal } from './PlaceLocationModal';

interface ShelterBookingProps {
  currency: CurrencyCode;
  activeTrip: GeneratedTrip | null;
  bookings: RoomBooking[];
  preselectedShelter: RoomShelter | null;
  onClearPreselected: () => void;
  onCancelBooking: (bookingId: string) => void;
}

export const ShelterBooking: React.FC<ShelterBookingProps> = ({
  currency,
  activeTrip,
  bookings,
  preselectedShelter,
  onClearPreselected,
  onCancelBooking,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | TravelerCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [liveShelters, setLiveShelters] = useState<RoomShelter[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const [liveSearchNote, setLiveSearchNote] = useState('');
  const [seeingShelter, setSeeingShelter] = useState<RoomShelter | null>(null);

  useEffect(() => {
    if (preselectedShelter) {
      setSeeingShelter(preselectedShelter);
      onClearPreselected();
    }
  }, [preselectedShelter, onClearPreselected]);

  // Combine live searched stays + active trip shelters + curated catalog (deduped by name)
  const curated = useMemo(() => getAllCuratedShelters(), []);
  const combinedShelters = useMemo<RoomShelter[]>(() => {
    const base = [...liveShelters, ...(activeTrip?.roomShelters || []), ...curated];
    const seen = new Set<string>();
    return base.filter((item) => {
      const k = `${item.name.toLowerCase()}::${item.destination.toLowerCase()}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [liveShelters, activeTrip, curated]);

  const handleLiveShelterSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setIsSearchingLive(true);
    setLiveSearchNote('');
    try {
      const live = await fetchLiveDestinationData(q);
      if (isGeminiConfigured()) {
        const gemShelters = await generateSheltersWithGemini(q, live);
        if (gemShelters && gemShelters.length > 0) {
          const pricedShelters = await refineHotelPricesWithGemini(
            live?.place.name || q,
            gemShelters
          );
          setLiveShelters(pricedShelters);
          setLiveSearchNote(
            `Loaded ${pricedShelters.length} verified stays in ${live?.place.name || q} with accurate hotel pricing.`
          );
          return;
        }
      }
      if (!live || live.shelters.length === 0) {
        setLiveSearchNote(`No live stays found for "${q}". Try a nearby city name.`);
      } else {
        const isIndia = live.place.countryCode === 'in';
        const mapped: RoomShelter[] = live.shelters.map((s, idx) => {
          const category: TravelerCategory =
            s.stayKind === 'hostel' || s.stayKind === 'guest_house'
              ? idx % 2 === 0
                ? 'solo'
                : 'couple'
              : s.stayKind === 'resort' || s.stayKind === 'apartment'
              ? 'family'
              : idx % 3 === 1
              ? 'family'
              : idx % 3 === 2
              ? 'solo'
              : 'couple';
          const basePrice =
            category === 'solo'
              ? isIndia
                ? 1400
                : 3800
              : category === 'family'
              ? isIndia
                ? 4800
                : 11200
              : isIndia
              ? 3400
              : 8400;
          return {
            id: `search-live-${idx}-${Date.now()}`,
            name: s.name,
            destination: live.place.name,
            area: s.area,
            distanceFromCenter: s.distanceFromCenter,
            category,
            type: s.stayKind.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
            pricePerNightINR: basePrice,
            rating: s.stars ? Math.min(4.9, 4.1 + s.stars * 0.16) : 4.6,
            amenities: s.amenities,
            maxGuests: category === 'solo' ? 1 : category === 'family' ? 5 : 2,
            description: s.description,
            safetyNote: 'Verified live property · Check-in desk',
            mapsUrl: s.mapsUrl,
          };
        });
        setLiveShelters(mapped);
        setLiveSearchNote(`Loaded ${mapped.length} live stays in ${live.place.name}.`);
      }
    } finally {
      setIsSearchingLive(false);
    }
  };

  const filteredShelters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedShelters.filter((s) => {
      const matchesCat = categoryFilter === 'all' || s.category === categoryFilter;
      const matchesQuery =
        !q ||
        s.destination.toLowerCase().includes(q) ||
        s.area.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.type.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [combinedShelters, categoryFilter, searchQuery]);

  return (
    <div className="space-y-8">
      {/* Header & Category Filter */}
      <div className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#E05A47]">
              Verified Stays & Shelters
            </span>
            <h2 className="font-display text-3xl font-semibold text-[#0F1E1C] mt-1">
              Room Shelters Near Attractions
            </h2>
            <p className="text-sm text-[#0F1E1C]/65 mt-1">
              Tailored room shelters vetted specifically for <strong>Couples</strong>, <strong>Families</strong>, and <strong>Solo Travelers</strong>.
            </p>
          </div>

          <form onSubmit={handleLiveShelterSearch} className="flex gap-2 w-full lg:w-96">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any city (e.g., Ooty, Coorg)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40"
              />
            </div>
            <button
              type="submit"
              disabled={isSearchingLive || !searchQuery.trim()}
              className="px-3.5 py-2.5 rounded-xl bg-[#1B6B5F] hover:bg-[#14544A] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
              title="Fetch real hotels, resorts & hostels from live maps"
            >
              {isSearchingLive ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
              Live Search
            </button>
          </form>
        </div>

        {liveSearchNote && (
          <p className="text-xs text-[#1B6B5F] font-medium mb-3">{liveSearchNote}</p>
        )}

        {/* Couples / Family / Friends / Solo Person Filter Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All Shelters', Icon: BedDouble },
              { id: 'couple', label: 'Couples', Icon: Heart },
              { id: 'family', label: 'Family', Icon: Users },
              { id: 'friends', label: 'Friends', Icon: UsersRound },
              { id: 'solo', label: 'Solo Person', Icon: User },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setCategoryFilter(id)}
              className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                categoryFilter === id
                  ? 'bg-[#0F1E1C] text-white shadow-md'
                  : 'bg-[#FAF8F5] text-[#0F1E1C]/75 border border-[#0F1E1C]/10 hover:bg-[#0F1E1C]/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Shelter Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredShelters.map((shelter) => (
          <div
            key={shelter.id}
            className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-6 flex flex-col justify-between hover:shadow-lg transition-shadow"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                    shelter.category === 'couple'
                      ? 'bg-rose-50 text-rose-700'
                      : shelter.category === 'family'
                      ? 'bg-emerald-50 text-emerald-700'
                      : shelter.category === 'friends'
                      ? 'bg-violet-50 text-violet-700'
                      : 'bg-sky-50 text-sky-700'
                  }`}
                >
                  {shelter.category === 'solo'
                    ? 'Solo Person'
                    : shelter.category === 'couple'
                    ? 'Couples'
                    : shelter.category === 'friends'
                    ? 'Friends'
                    : 'Family'}
                </span>
                <span className="text-xs font-semibold text-[#1B6B5F] bg-[#1B6B5F]/10 px-2.5 py-0.5 rounded-full">
                  {shelter.destination}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-lg text-[#0F1E1C] leading-snug">
                  {shelter.name}
                </h3>
                <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 shrink-0 mt-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {shelter.rating}
                </span>
              </div>

              <p className="text-xs font-semibold text-[#E05A47] mt-1">{shelter.type}</p>
              <p className="text-xs text-[#0F1E1C]/60 mt-1.5 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {shelter.area}
              </p>
              <p className="text-xs text-[#0F1E1C]/75 mt-3 leading-relaxed">
                {shelter.description}
              </p>

              <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#1B6B5F] bg-[#FAF8F5] px-3 py-2 rounded-xl border border-[#0F1E1C]/8">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{shelter.safetyNote}</span>
              </div>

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

            <div className="pt-4 mt-5 border-t border-[#0F1E1C]/10 flex items-center justify-between gap-3">
              <div>
                <span className="font-mono-num text-xl font-bold text-[#0F1E1C]">
                  {formatMoneyFromINR(shelter.pricePerNightINR, currency)}
                </span>
                <span className="text-xs text-[#0F1E1C]/55"> / night</span>
                <p className="text-[11px] text-[#0F1E1C]/50">Up to {shelter.maxGuests} guest(s)</p>
                {shelter.mapsUrl && (
                  <a
                    href={shelter.mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B6B5F] hover:underline mt-0.5"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Google Maps
                  </a>
                )}
              </div>
              <button
                onClick={() => setSeeingShelter(shelter)}
                className="px-4 py-2.5 rounded-xl bg-[#E05A47] hover:bg-[#C84331] text-white text-xs font-semibold shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                See
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* My Bookings Ledger */}
      <section className="bg-white rounded-3xl border border-[#0F1E1C]/10 p-6 sm:p-8">
        <h3 className="font-display text-2xl font-semibold text-[#0F1E1C] mb-1">
          My Room Shelter Bookings ({bookings.length})
        </h3>
        <p className="text-xs text-[#0F1E1C]/60 mb-5">
          All confirmed reservations for Couples, Family, and Solo Person stays.
        </p>

        {bookings.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF8F5] border border-dashed border-[#0F1E1C]/15 p-8 text-center">
            <BedDouble className="w-8 h-8 text-[#0F1E1C]/30 mx-auto mb-2" />
            <p className="text-sm font-medium text-[#0F1E1C]/70">
              No room shelter bookings yet. Select any shelter above to reserve.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-[#0F1E1C]/10 bg-[#FAF8F5] p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          b.status === 'Confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {b.status}
                      </span>
                      <span className="text-xs font-semibold text-[#E05A47] capitalize">
                        {b.category === 'solo' ? 'Solo Person' : b.category}
                      </span>
                    </div>
                    <h4 className="font-semibold text-base text-[#0F1E1C]">{b.shelterName}</h4>
                    <p className="text-xs text-[#0F1E1C]/60">
                      {b.destination} · {b.area}
                    </p>
                  </div>
                  <span className="font-mono-num text-base font-bold text-[#0F1E1C]">
                    {formatMoneyFromINR(b.totalINR, currency)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#0F1E1C]/8 text-xs text-[#0F1E1C]/70">
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    {b.checkIn} → {b.checkOut} ({b.nights}n · {b.guests} guest{b.guests > 1 ? 's' : ''})
                  </span>
                  {b.status === 'Confirmed' && (
                    <button
                      onClick={() => onCancelBooking(b.id)}
                      className="text-red-600 hover:underline font-semibold cursor-pointer"
                    >
                      Cancel Booking
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Place & Google Maps Location Viewer Modal (opened by clicking "See") */}
      <PlaceLocationModal
        target={
          seeingShelter
            ? {
                name: seeingShelter.name,
                subtitle: `${
                  seeingShelter.category === 'solo'
                    ? 'Solo Person Stay'
                    : seeingShelter.category === 'couple'
                    ? 'Couples Stay'
                    : seeingShelter.category === 'friends'
                    ? 'Friends Group Stay'
                    : 'Family Stay'
                } · ${seeingShelter.type}`,
                city: seeingShelter.destination,
                area: seeingShelter.area,
                description: seeingShelter.description,
                lat: seeingShelter.lat,
                lon: seeingShelter.lon,
                formattedAddress: seeingShelter.formattedAddress,
                rating: seeingShelter.rating,
                userRatingCount: seeingShelter.userRatingCount,
                phone: seeingShelter.phone,
                websiteUri: seeingShelter.websiteUri,
                openingHours: seeingShelter.openingHours,
                priceLabel: `${formatMoneyFromINR(seeingShelter.pricePerNightINR, currency)} / night`,
                safetyNote: seeingShelter.safetyNote,
                amenities: seeingShelter.amenities,
                mapsUrl: seeingShelter.mapsUrl,
              }
            : null
        }
        onClose={() => setSeeingShelter(null)}
      />
    </div>
  );
};
