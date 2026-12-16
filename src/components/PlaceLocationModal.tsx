import React, { useEffect, useState } from 'react';
import {
  X,
  MapPin,
  Star,
  Phone,
  Globe,
  Clock,
  ExternalLink,
  ShieldCheck,
  Loader2,
  Navigation,
} from 'lucide-react';
import {
  buildInteractiveMapEmbedUrl,
  GooglePlaceResult,
  isGoogleMapsConfigured,
  lookupGooglePlaceLocation,
} from '../services/googleMapsApi';

export interface PlaceLocationTarget {
  name: string;
  subtitle?: string;
  city?: string;
  area?: string;
  description?: string;
  lat?: number;
  lon?: number;
  formattedAddress?: string;
  rating?: number;
  userRatingCount?: number;
  phone?: string;
  websiteUri?: string;
  openingHours?: string;
  priceLabel?: string;
  safetyNote?: string;
  amenities?: string[];
  mapsUrl?: string;
  infoUrl?: string;
}

interface PlaceLocationModalProps {
  target: PlaceLocationTarget | null;
  onClose: () => void;
}

export const PlaceLocationModal: React.FC<PlaceLocationModalProps> = ({
  target,
  onClose,
}) => {
  const [resolved, setResolved] = useState<GooglePlaceResult | null>(null);
  const [isLookingUp, setIsLookingUp] = useState(false);

  useEffect(() => {
    if (!target) {
      setResolved(null);
      return;
    }

    // If we already have exact coordinates & formatted address, skip redundant lookup
    if (
      typeof target.lat === 'number' &&
      typeof target.lon === 'number' &&
      target.formattedAddress
    ) {
      setResolved(null);
      setIsLookingUp(false);
      return;
    }

    if (!isGoogleMapsConfigured()) {
      setResolved(null);
      return;
    }

    let cancelled = false;
    setIsLookingUp(true);
    setResolved(null);

    void lookupGooglePlaceLocation(target.name, target.city)
      .then((res) => {
        if (!cancelled) {
          setResolved(res);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLookingUp(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!target) return null;

  const lat = resolved?.lat ?? target.lat;
  const lon = resolved?.lon ?? target.lon;
  const address = resolved?.formattedAddress || target.formattedAddress || target.area || target.city || '';
  const rating = resolved?.rating ?? target.rating;
  const reviewCount = resolved?.userRatingCount ?? target.userRatingCount;
  const phone = resolved?.phone || target.phone;
  const website = resolved?.websiteUri || target.websiteUri;
  const openingHours = resolved?.openingHours || target.openingHours;
  const mapsUrl =
    resolved?.googleMapsUri ||
    target.mapsUrl ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${target.name} ${target.city || ''}`.trim()
    )}`;

  const embedUrl = buildInteractiveMapEmbedUrl({
    lat,
    lon,
    query: `${target.name} ${target.city || target.area || ''}`.trim(),
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#0F1E1C]/10 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="bg-[#0F1E1C] text-white px-6 py-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            {target.subtitle && (
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#F4C983] mb-0.5">
                {target.subtitle}
              </span>
            )}
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-white truncate">
              {target.name}
            </h3>
            <p className="text-xs text-white/75 flex items-center gap-1.5 mt-1">
              <MapPin className="w-3.5 h-3.5 text-[#E05A47] shrink-0" />
              <span className="truncate">{address || 'Resolving Google Maps location...'}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/75 cursor-pointer shrink-0"
            aria-label="Close place details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Interactive Google Map */}
          <div className="relative rounded-2xl overflow-hidden border border-[#0F1E1C]/12 bg-[#FAF8F5] h-64 sm:h-72">
            {isLookingUp && (
              <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-full bg-white/95 shadow-sm border border-[#0F1E1C]/10 text-[11px] font-semibold text-[#0F1E1C] flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E05A47]" />
                Pinpointing exact Google Maps location...
              </div>
            )}
            <iframe
              title={`Google Map for ${target.name}`}
              src={embedUrl}
              className="w-full h-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          {/* Key Metadata Badges */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {typeof rating === 'number' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {rating.toFixed(1)}
                {typeof reviewCount === 'number' && (
                  <span className="text-amber-700/75 font-normal">
                    ({reviewCount.toLocaleString()} reviews)
                  </span>
                )}
              </span>
            )}

            {target.priceLabel && (
              <span className="font-mono-num px-3 py-1 rounded-full bg-[#1B6B5F]/10 text-[#1B6B5F] font-semibold">
                {target.priceLabel}
              </span>
            )}

            {typeof lat === 'number' && typeof lon === 'number' && (
              <span className="font-mono-num inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FAF8F5] border border-[#0F1E1C]/10 text-[#0F1E1C]/75">
                <Navigation className="w-3 h-3 text-[#E05A47]" />
                {lat.toFixed(5)}, {lon.toFixed(5)}
              </span>
            )}
          </div>

          {/* Description */}
          {(resolved?.editorialSummary || target.description) && (
            <p className="text-xs sm:text-sm text-[#0F1E1C]/80 leading-relaxed">
              {resolved?.editorialSummary || target.description}
            </p>
          )}

          {/* Details Grid */}
          <div className="rounded-2xl bg-[#FAF8F5] border border-[#0F1E1C]/10 p-4 space-y-2.5 text-xs">
            {address && (
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#E05A47] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#0F1E1C]">Exact Address: </span>
                  <span className="text-[#0F1E1C]/75">{address}</span>
                </div>
              </div>
            )}
            {openingHours && (
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-[#1B6B5F] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#0F1E1C]">Hours: </span>
                  <span className="text-[#0F1E1C]/75">{openingHours}</span>
                </div>
              </div>
            )}
            {phone && (
              <div className="flex items-start gap-2">
                <Phone className="w-4 h-4 text-[#1B6B5F] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[#0F1E1C]">Phone: </span>
                  <a href={`tel:${phone}`} className="text-[#1B6B5F] hover:underline font-mono-num">
                    {phone}
                  </a>
                </div>
              </div>
            )}
            {website && (
              <div className="flex items-start gap-2">
                <Globe className="w-4 h-4 text-[#1B6B5F] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-semibold text-[#0F1E1C]">Website: </span>
                  <a
                    href={website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#1B6B5F] hover:underline break-all"
                  >
                    {website}
                  </a>
                </div>
              </div>
            )}
            {target.safetyNote && (
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span className="text-emerald-800 font-medium">{target.safetyNote}</span>
              </div>
            )}
          </div>

          {/* Amenities */}
          {target.amenities && target.amenities.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {target.amenities.map((a) => (
                <span
                  key={a}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] border border-[#0F1E1C]/10 text-[11px] font-medium text-[#0F1E1C]/75"
                >
                  {a}
                </span>
              ))}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[#0F1E1C]/10">
            {target.infoUrl && (
              <a
                href={target.infoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl border border-[#0F1E1C]/15 hover:bg-[#FAF8F5] text-xs font-semibold text-[#0F1E1C] flex items-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5" />
                Wikipedia
              </a>
            )}
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-[#1B6B5F] hover:bg-[#14544A] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open in Google Maps
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
