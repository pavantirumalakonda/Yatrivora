import React, { useState } from 'react';
import {
  X,
  User,
  Lock,
  History,
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
  ChevronRight,
  Clock,
  MapPin,
  KeyRound,
  LogOut,
} from 'lucide-react';
import { CurrencyCode, GeneratedTrip, UserAccount } from '../types';
import { formatMoneyFromINR } from '../utils/currency';
import {
  firebaseChangePassword,
  firebaseUpdateDisplayName,
  formatFirebaseAuthError,
  isFirebaseConfigured,
} from '../lib/firebase';
import { getUsers, saveUsers } from '../utils/storage';

type ProfileTab = 'account' | 'history' | 'saved';

interface ProfileModalProps {
  isOpen: boolean;
  user: UserAccount;
  currency: CurrencyCode;
  searchHistory: GeneratedTrip[];
  savedTrips: GeneratedTrip[];
  onClose: () => void;
  onUserUpdated: (updated: UserAccount) => void;
  onOpenTrip: (trip: GeneratedTrip) => void;
  onDeleteHistoryItem: (tripId: string) => void;
  onClearHistory: () => void;
  onDeleteSavedTrip: (tripId: string) => void;
  onSignOut: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  user,
  currency,
  searchHistory,
  savedTrips,
  onClose,
  onUserUpdated,
  onOpenTrip,
  onDeleteHistoryItem,
  onClearHistory,
  onDeleteSavedTrip,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('account');

  // Display name editing
  const [displayName, setDisplayName] = useState(user.name);
  const [nameMsg, setNameMsg] = useState('');
  const [savingName, setSavingName] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [passError, setPassError] = useState('');
  const [passSuccess, setPassSuccess] = useState('');
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);

  if (!isOpen) return null;

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) return;
    setSavingName(true);
    setNameMsg('');
    try {
      if (isFirebaseConfigured()) {
        await firebaseUpdateDisplayName(trimmed);
      } else {
        const users = getUsers();
        saveUsers(
          users.map((u) => (u.id === user.id ? { ...u, name: trimmed } : u))
        );
      }
      onUserUpdated({ ...user, name: trimmed });
      setNameMsg('Name updated!');
      setTimeout(() => setNameMsg(''), 3000);
    } finally {
      setSavingName(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError('');
    setPassSuccess('');

    if (newPassword.length < 6) {
      setPassError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError('New password and confirmation do not match.');
      return;
    }

    setIsUpdatingPass(true);
    try {
      if (isFirebaseConfigured()) {
        await firebaseChangePassword(currentPassword, newPassword);
      } else {
        const users = getUsers();
        const found = users.find((u) => u.id === user.id);
        if (!found) {
          throw new Error('Account not found.');
        }
        if (found.password && found.password !== currentPassword) {
          throw new Error('Current password is incorrect.');
        }
        saveUsers(
          users.map((u) =>
            u.id === user.id ? { ...u, password: newPassword } : u
          )
        );
        onUserUpdated({ ...user, password: newPassword });
      }
      setPassSuccess('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPassError(formatFirebaseAuthError(err));
    } finally {
      setIsUpdatingPass(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-[#0F1E1C]/10 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Profile Header */}
        <div className="bg-[#0F1E1C] text-white px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center text-white text-lg font-bold shadow-md shrink-0"
              style={{ backgroundColor: user.avatarColor }}
            >
              {user.name[0]?.toUpperCase() || 'Y'}
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-white truncate">
                {user.name}
              </h2>
              <p className="text-xs text-white/70 truncate">
                {user.email} · {user.provider === 'google' ? 'Google Account' : 'Email Account'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/10 text-white/75 cursor-pointer shrink-0"
            aria-label="Close profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Navigation Buttons: Account/Password, History, Saved */}
        <div className="px-6 pt-4 pb-3 border-b border-[#0F1E1C]/10 bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'account'
                  ? 'bg-[#0F1E1C] text-white shadow-sm'
                  : 'bg-white text-[#0F1E1C]/75 border border-[#0F1E1C]/10 hover:bg-[#0F1E1C]/5'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              Account & Password
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-[#0F1E1C] text-white shadow-sm'
                  : 'bg-white text-[#0F1E1C]/75 border border-[#0F1E1C]/10 hover:bg-[#0F1E1C]/5'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              History
              {searchHistory.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#1B6B5F] text-white text-[10px]">
                  {searchHistory.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'saved'
                  ? 'bg-[#0F1E1C] text-white shadow-sm'
                  : 'bg-white text-[#0F1E1C]/75 border border-[#0F1E1C]/10 hover:bg-[#0F1E1C]/5'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" />
              Saved
              {savedTrips.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#E05A47] text-white text-[10px]">
                  {savedTrips.length}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            className="px-3 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {activeTab === 'account' && (
            <div className="space-y-6">
              {/* Name Card */}
              <form
                onSubmit={handleSaveName}
                className="rounded-2xl border border-[#0F1E1C]/10 bg-[#FAF8F5] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-[#0F1E1C] flex items-center gap-2">
                    <User className="w-4 h-4 text-[#1B6B5F]" />
                    Your Profile Name
                  </h3>
                  {nameMsg && (
                    <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {nameMsg}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your display name"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-[#0F1E1C]/15 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B5F]/40"
                    required
                  />
                  <button
                    type="submit"
                    disabled={savingName || !displayName.trim()}
                    className="px-4 py-2 rounded-xl bg-[#1B6B5F] hover:bg-[#14544A] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingName ? 'Saving...' : 'Update Name'}
                  </button>
                </div>
              </form>

              {/* Change Password Form */}
              <div className="rounded-2xl border border-[#0F1E1C]/10 bg-white p-5">
                <h3 className="font-semibold text-base text-[#0F1E1C] flex items-center gap-2 mb-1">
                  <KeyRound className="w-4 h-4 text-[#E05A47]" />
                  Change Password
                </h3>
                <p className="text-xs text-[#0F1E1C]/60 mb-4">
                  {user.provider === 'google'
                    ? 'You signed in with Google. Password management is handled through your Google Account.'
                    : 'Enter your current password and choose a new password (minimum 6 characters).'}
                </p>

                {passError && (
                  <div className="mb-3 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                    {passError}
                  </div>
                )}
                {passSuccess && (
                  <div className="mb-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-700 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {passSuccess}
                  </div>
                )}

                {user.provider !== 'google' && (
                  <form onSubmit={handleChangePassword} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F1E1C]/75 mb-1">
                        Current Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showCurrent ? 'text' : 'password'}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                          className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrent((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0F1E1C]/45 hover:text-[#0F1E1C] cursor-pointer"
                          aria-label="Toggle current password visibility"
                        >
                          {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[#0F1E1C]/75 mb-1">
                          New Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showNew ? 'text' : 'password'}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Min 6 characters"
                            className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowNew((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0F1E1C]/45 hover:text-[#0F1E1C] cursor-pointer"
                            aria-label="Toggle new password visibility"
                          >
                            {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#0F1E1C]/75 mb-1">
                          Confirm New Password
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showNew ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter new password"
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5] text-sm focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isUpdatingPass}
                      className="px-5 py-2.5 rounded-xl bg-[#0F1E1C] hover:bg-[#19302D] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {isUpdatingPass && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Update Password
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-base text-[#0F1E1C]">
                    Previous Search History ({searchHistory.length})
                  </h3>
                  <p className="text-xs text-[#0F1E1C]/60">
                    All destinations and itineraries you previously searched for.
                  </p>
                </div>
                {searchHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>

              {searchHistory.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF8F5] border border-dashed border-[#0F1E1C]/15 p-8 text-center">
                  <History className="w-8 h-8 text-[#0F1E1C]/30 mx-auto mb-2" />
                  <p className="text-sm font-medium text-[#0F1E1C]/70">
                    No previous searches yet. Generate a trip in the planner and it will appear here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {searchHistory.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-[#0F1E1C]/10 bg-[#FAF8F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-sm text-[#0F1E1C] flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#E05A47]" />
                            {item.destination}
                          </h4>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-[#0F1E1C]/10 text-[#0F1E1C]/70 capitalize">
                            {item.days}d · {item.travelerCategory}
                            {item.personCount ? ` (${item.personCount} pax)` : ''}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[#1B6B5F]">
                            {formatMoneyFromINR(item.estimatedTotalINR, currency)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#0F1E1C]/55 mt-1 flex items-center gap-1.5">
                          <Clock className="w-3 h-3" />
                          {new Date(item.createdAt).toLocaleString()}
                          {item.preferences ? ` · Requirements: ${item.preferences}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenTrip(item);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#0F1E1C] hover:bg-[#E05A47] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          View Results
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteHistoryItem(item.id)}
                          className="p-1.5 rounded-lg text-[#0F1E1C]/40 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Delete from history"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'saved' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-semibold text-base text-[#0F1E1C]">
                  Saved Trips ({savedTrips.length})
                </h3>
                <p className="text-xs text-[#0F1E1C]/60">
                  Trips you saved after generating search results.
                </p>
              </div>

              {savedTrips.length === 0 ? (
                <div className="rounded-2xl bg-[#FAF8F5] border border-dashed border-[#0F1E1C]/15 p-8 text-center">
                  <Bookmark className="w-8 h-8 text-[#0F1E1C]/30 mx-auto mb-2" />
                  <p className="text-sm font-medium text-[#0F1E1C]/70">
                    No saved trips yet. Click &ldquo;Save Trip for Later&rdquo; on any generated trip to save it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {savedTrips.map((trip) => (
                    <div
                      key={trip.id}
                      className="rounded-2xl border border-[#0F1E1C]/10 bg-[#FAF8F5] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-semibold text-sm text-[#0F1E1C] flex items-center gap-1.5">
                            <Bookmark className="w-3.5 h-3.5 text-[#E05A47]" />
                            {trip.destination}
                          </h4>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-[#0F1E1C]/10 text-[#0F1E1C]/70 capitalize">
                            {trip.days}d · {trip.travelerCategory}
                            {trip.personCount ? ` (${trip.personCount} pax)` : ''}
                          </span>
                          <span className="font-mono-num text-xs font-bold text-[#1B6B5F]">
                            {formatMoneyFromINR(trip.estimatedTotalINR, currency)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#0F1E1C]/60 mt-1 truncate">
                          {trip.region}
                          {trip.preferences ? ` · ${trip.preferences}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenTrip(trip);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#1B6B5F] hover:bg-[#14544A] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          Open Trip
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedTrip(trip.id)}
                          className="p-1.5 rounded-lg text-[#0F1E1C]/40 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Remove saved trip"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
