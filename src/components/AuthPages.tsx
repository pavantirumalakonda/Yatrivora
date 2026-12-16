import React, { useState } from 'react';
import {
  Compass,
  Mail,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  KeyRound,
  UserPlus,
  LogIn,
  X,
  Loader2,
} from 'lucide-react';
import { UserAccount } from '../types';
import { getUsers, saveUsers } from '../utils/storage';
import {
  firebaseEmailLogin,
  firebaseEmailSignup,
  firebaseGoogleLogin,
  firebaseResetPassword,
  formatFirebaseAuthError,
  isFirebaseConfigured,
} from '../lib/firebase';

interface AuthPagesProps {
  onAuthSuccess: (user: UserAccount) => void;
  existingSessionUser?: UserAccount | null;
}

type AuthView = 'signin' | 'signup' | 'forgot';

const GOOGLE_DEMO_ACCOUNTS = [
  { name: 'Aarav Sharma', email: 'aarav.sharma@gmail.com', color: '#E05A47' },
  { name: 'Maya Lin', email: 'maya.travels@gmail.com', color: '#1B6B5F' },
];

const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const AuthPages: React.FC<AuthPagesProps> = ({
  onAuthSuccess,
  existingSessionUser,
}) => {
  const [view, setView] = useState<AuthView>('signin');
  const firebaseActive = isFirebaseConfigured();

  // Sign In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // Sign Up state (strictly email + password + Continue with Google)
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPass, setShowSignupPass] = useState(false);

  // Forgot Password state
  const [resetEmail, setResetEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  // Feedback, loading & modals
  const [error, setError] = useState('');
  const [offerQuickRegister, setOfferQuickRegister] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [customGoogleEmail, setCustomGoogleEmail] = useState('');

  const clearFeedback = () => {
    setError('');
    setOfferQuickRegister(false);
    setSuccessMsg('');
    setResetMessage('');
  };

  const createLocalAccount = (email: string, password: string): UserAccount => {
    const users = getUsers();
    const rawName = email.split('@')[0].replace(/[._-]+/g, ' ');
    const displayName = rawName
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join(' ');

    const newUser: UserAccount = {
      id: `usr-${Date.now()}`,
      email,
      password,
      provider: 'email',
      name: displayName || 'Yatrivora Traveler',
      avatarColor: '#1B6B5F',
      createdAt: new Date().toISOString(),
    };

    saveUsers([...users, newUser]);
    return newUser;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const email = loginEmail.trim().toLowerCase();
    if (!email || !email.includes('@') || !loginPassword) {
      setError('Please enter a valid email and password.');
      return;
    }

    if (firebaseActive) {
      setIsLoading(true);
      try {
        const user = await firebaseEmailLogin(email, loginPassword);
        onAuthSuccess(user);
      } catch (err) {
        setError(formatFirebaseAuthError(err));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Local mode (with seeded default accounts & instant 1-click registration if new email)
    const users = getUsers();
    const found = users.find((u) => u.email.toLowerCase() === email);
    if (!found) {
      setError(
        `No local account found for ${email} yet. Click below to create & log in right away, or connect Firebase.`
      );
      setOfferQuickRegister(true);
      return;
    }
    if (found.password && found.password !== loginPassword) {
      setError('Incorrect password. You can use "Forgot Password?" to reset it.');
      return;
    }
    if (!found.password) {
      if (loginPassword.length < 6) {
        setError('Please enter a password of at least 6 characters.');
        return;
      }
      const updated = users.map((u) =>
        u.email.toLowerCase() === email ? { ...u, password: loginPassword } : u
      );
      saveUsers(updated);
      onAuthSuccess({ ...found, password: loginPassword });
      return;
    }

    onAuthSuccess(found);
  };

  const handleQuickRegisterAndLogin = () => {
    clearFeedback();
    const email = loginEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (loginPassword.length < 6) {
      setError('Password must be at least 6 characters to create an account.');
      return;
    }
    const newUser = createLocalAccount(email, loginPassword);
    onAuthSuccess(newUser);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const email = signupEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (signupPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (firebaseActive) {
      setIsLoading(true);
      try {
        const user = await firebaseEmailSignup(email, signupPassword);
        onAuthSuccess(user);
      } catch (err) {
        setError(formatFirebaseAuthError(err));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    const users = getUsers();
    const existing = users.find((u) => u.email.toLowerCase() === email);
    if (existing) {
      setError('An account with this email already exists. Please sign in.');
      return;
    }

    const newUser = createLocalAccount(email, signupPassword);
    onAuthSuccess(newUser);
  };

  const handleGoogleButtonClick = async () => {
    clearFeedback();
    if (firebaseActive) {
      setIsLoading(true);
      try {
        const user = await firebaseGoogleLogin();
        onAuthSuccess(user);
      } catch (err) {
        setError(formatFirebaseAuthError(err));
      } finally {
        setIsLoading(false);
      }
      return;
    }
    setGoogleModalOpen(true);
  };

  const completeLocalGoogleAuth = (
    emailInput: string,
    nameInput?: string,
    colorInput?: string
  ) => {
    const email = emailInput.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Please enter a valid Google email.');
      return;
    }
    const users = getUsers();
    let user = users.find((u) => u.email.toLowerCase() === email);
    if (!user) {
      const derivedName =
        nameInput ||
        email
          .split('@')[0]
          .replace(/[._-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
      user = {
        id: `usr-g-${Date.now()}`,
        email,
        provider: 'google',
        name: derivedName,
        avatarColor: colorInput || '#E05A47',
        createdAt: new Date().toISOString(),
      };
      saveUsers([...users, user]);
    }
    setGoogleModalOpen(false);
    onAuthSuccess(user);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearFeedback();
    const email = resetEmail.trim().toLowerCase();
    if (!email || !email.includes('@')) {
      setError('Please enter your registered email address.');
      return;
    }

    if (firebaseActive) {
      setIsLoading(true);
      try {
        await firebaseResetPassword(email);
        setResetMessage(
          `Password reset email sent to ${email}. Check your inbox and log in with your new password.`
        );
      } catch (err) {
        setError(formatFirebaseAuthError(err));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (newPassword.length < 6) {
      setError('Please enter a new password of at least 6 characters.');
      return;
    }

    const users = getUsers();
    const idx = users.findIndex((u) => u.email.toLowerCase() === email);
    if (idx === -1) {
      setError('No account matches that email address.');
      return;
    }

    const updated = [...users];
    updated[idx] = { ...updated[idx], password: newPassword };
    saveUsers(updated);
    setResetMessage('Password updated! You can now sign in with your new password.');
    setTimeout(() => {
      setLoginEmail(email);
      setLoginPassword('');
      setView('signin');
      setSuccessMsg('Password reset successful. Please log in.');
    }, 1200);
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF8F5] flex flex-col lg:flex-row">
      {/* Left Brand Showcase Panel */}
      <div className="lg:w-[46%] bg-[#0F1E1C] text-[#FAF8F5] p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#E05A47]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-72 h-72 bg-[#1B6B5F]/30 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#E05A47] flex items-center justify-center shadow-lg shadow-[#E05A47]/30">
            <Compass className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="font-display text-2xl font-semibold tracking-tight text-white">
              Yatrivora
            </span>
            <p className="text-[11px] uppercase tracking-[0.18em] text-[#F4C983]">
              AI Travel Companion
            </p>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0">
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold leading-[1.12] text-white mb-5">
            Every destination, budget & transit fare in one intelligent plan.
          </h2>
          <p className="text-[#FAF8F5]/75 text-sm sm:text-base max-w-md leading-relaxed mb-8">
            Generate day-by-day itineraries, reserve vetted room shelters for couples, families or solo journeys, and compare Train, Bus, Airways & Ship expenses effortlessly.
          </p>

          <div className="grid grid-cols-2 gap-3 max-w-md">
            {[
              ['AI Trip Builder', 'Places, food, stays & rentals'],
              ['Shelter Booking', 'Couples, Family & Solo stays'],
              ['Fare Checker', 'Train, Bus, Airways & Ships'],
              ['Cloud Sync', 'Your trips & expenses saved'],
            ].map(([title, sub]) => (
              <div
                key={title}
                className="rounded-2xl bg-white/8 border border-white/10 p-3.5 backdrop-blur-sm"
              >
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="text-xs text-white/65 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/45">
          Yatrivora Travel Platform · Smart Itineraries & Expense Intelligence
        </p>
      </div>

      {/* Right Auth Card Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#0F1E1C]/10 shadow-xl shadow-[#0F1E1C]/5 p-7 sm:p-9">
          {view === 'signin' && (
            <>
              <div className="mb-5">
                <span className="inline-block text-xs font-semibold uppercase tracking-widest text-[#E05A47] mb-1.5">
                  Welcome to Yatrivora
                </span>
                <h1 className="font-display text-3xl font-semibold text-[#0F1E1C]">
                  Sign in to continue
                </h1>
                <p className="text-sm text-[#0F1E1C]/65 mt-1">
                  Log in with your email, create a new account, or continue with Google.
                </p>
              </div>

              {existingSessionUser && (
                <div className="mb-4 rounded-2xl bg-[#1B6B5F]/8 border border-[#1B6B5F]/25 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: existingSessionUser.avatarColor }}
                    >
                      {existingSessionUser.name[0]?.toUpperCase() || 'Y'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1E1C] truncate">
                        Signed in as {existingSessionUser.name}
                      </p>
                      <p className="text-[11px] text-[#0F1E1C]/60 truncate">
                        {existingSessionUser.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAuthSuccess(existingSessionUser)}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-[#1B6B5F] hover:bg-[#14544A] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    Continue
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {!firebaseActive && (
                <div className="mb-4 rounded-xl bg-[#FAF8F5] border border-[#0F1E1C]/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-[#0F1E1C]/75">
                    <span className="font-semibold text-[#0F1E1C]">Default Login:</span>{' '}
                    <code className="font-mono-num">traveler@yatrivora.com</code>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setLoginEmail('traveler@yatrivora.com');
                      setLoginPassword('yatrivora123');
                    }}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#0F1E1C] text-white text-[11px] font-semibold hover:bg-[#19302D] cursor-pointer"
                  >
                    Auto-Fill
                  </button>
                </div>
              )}

              {error && (
                <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 space-y-2">
                  <p>{error}</p>
                  {offerQuickRegister && (
                    <button
                      type="button"
                      onClick={handleQuickRegisterAndLogin}
                      className="w-full py-1.5 px-3 rounded-lg bg-[#1B6B5F] hover:bg-[#14544A] text-white font-semibold text-xs transition-colors cursor-pointer"
                    >
                      Register & Login as {loginEmail.trim()}
                    </button>
                  )}
                </div>
              )}
              {successMsg && (
                <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-700 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {successMsg}
                </div>
              )}

              {/* Option 1: Login with Email & Password */}
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E1C]/80 mb-1.5">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5]/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40 focus:border-[#E05A47]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-[#0F1E1C]/80">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        clearFeedback();
                        setResetEmail(loginEmail);
                        setView('forgot');
                      }}
                      className="text-xs font-semibold text-[#E05A47] hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showLoginPass ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5]/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40 focus:border-[#E05A47]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0F1E1C]/45 hover:text-[#0F1E1C] cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-[#0F1E1C] hover:bg-[#19302D] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-70"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  Login
                </button>
              </form>

              <div className="relative my-5 flex items-center">
                <div className="flex-grow border-t border-[#0F1E1C]/10" />
                <span className="mx-3 text-[11px] uppercase tracking-wider text-[#0F1E1C]/45 font-medium">
                  Or choose another option
                </span>
                <div className="flex-grow border-t border-[#0F1E1C]/10" />
              </div>

              {/* Option 2 & 3: Continue with Google + Sign Up */}
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={handleGoogleButtonClick}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#0F1E1C]/15 bg-white hover:bg-[#FAF8F5] text-[#0F1E1C] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-70"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>

                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setView('signup');
                  }}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#E05A47]/35 bg-[#E05A47]/8 hover:bg-[#E05A47]/15 text-[#C84331] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  Sign Up (New Account)
                </button>
              </div>
            </>
          )}

          {view === 'signup' && (
            <>
              <div className="mb-6">
                <span className="inline-block text-xs font-semibold uppercase tracking-widest text-[#1B6B5F] mb-1.5">
                  Create Account
                </span>
                <h1 className="font-display text-3xl font-semibold text-[#0F1E1C]">
                  Sign Up for Yatrivora
                </h1>
              </div>

              {error && (
                <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}

              {/* Strictly ONLY email, password, Sign Up submit, and Continue with Google */}
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E1C]/80 mb-1.5">
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5]/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B5F]/40 focus:border-[#1B6B5F]"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F1E1C]/80 mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showSignupPass ? 'text' : 'password'}
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="Create a password (min 6 chars)"
                      className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5]/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#1B6B5F]/40 focus:border-[#1B6B5F]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPass((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#0F1E1C]/45 hover:text-[#0F1E1C] cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showSignupPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-[#1B6B5F] hover:bg-[#14544A] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-70"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Create Email Account
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="relative my-5 flex items-center">
                <div className="flex-grow border-t border-[#0F1E1C]/10" />
                <span className="mx-3 text-[11px] uppercase tracking-wider text-[#0F1E1C]/45 font-medium">
                  Or
                </span>
                <div className="flex-grow border-t border-[#0F1E1C]/10" />
              </div>

              <button
                type="button"
                disabled={isLoading}
                onClick={handleGoogleButtonClick}
                className="w-full py-2.5 px-4 rounded-xl border border-[#0F1E1C]/15 bg-white hover:bg-[#FAF8F5] text-[#0F1E1C] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-70"
              >
                <GoogleIcon />
                Continue with Google
              </button>

              <p className="text-center text-xs text-[#0F1E1C]/65 mt-5">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setView('signin');
                  }}
                  className="font-semibold text-[#E05A47] hover:underline cursor-pointer"
                >
                  Back to Login
                </button>
              </p>
            </>
          )}

          {view === 'forgot' && (
            <>
              <div className="mb-6">
                <span className="inline-block text-xs font-semibold uppercase tracking-widest text-[#E05A47] mb-1.5">
                  Account Recovery
                </span>
                <h1 className="font-display text-3xl font-semibold text-[#0F1E1C]">
                  Reset Password
                </h1>
                <p className="text-sm text-[#0F1E1C]/65 mt-1">
                  {firebaseActive
                    ? 'Enter your email and Firebase will send a password reset link.'
                    : 'Enter your registered email and set a new password.'}
                </p>
              </div>

              {error && (
                <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {error}
                </div>
              )}
              {resetMessage && (
                <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-700 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {resetMessage}
                </div>
              )}

              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F1E1C]/80 mb-1.5">
                    Registered Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5]/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40"
                      required
                    />
                  </div>
                </div>

                {existingSessionUser && (
                <div className="mb-4 rounded-2xl bg-[#1B6B5F]/8 border border-[#1B6B5F]/25 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: existingSessionUser.avatarColor }}
                    >
                      {existingSessionUser.name[0]?.toUpperCase() || 'Y'}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0F1E1C] truncate">
                        Signed in as {existingSessionUser.name}
                      </p>
                      <p className="text-[11px] text-[#0F1E1C]/60 truncate">
                        {existingSessionUser.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAuthSuccess(existingSessionUser)}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-[#1B6B5F] hover:bg-[#14544A] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    Continue
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {!firebaseActive && (
                  <div>
                    <label className="block text-xs font-semibold text-[#0F1E1C]/80 mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#0F1E1C]/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#0F1E1C]/15 bg-[#FAF8F5]/60 text-sm focus:outline-none focus:ring-2 focus:ring-[#E05A47]/40"
                        required
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-xl bg-[#E05A47] hover:bg-[#C84331] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-70"
                >
                  {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  {firebaseActive ? 'Send Reset Email' : 'Update Password'}
                </button>
              </form>

              <p className="text-center text-xs text-[#0F1E1C]/65 mt-5">
                Remembered your password?{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearFeedback();
                    setView('signin');
                  }}
                  className="font-semibold text-[#0F1E1C] hover:underline cursor-pointer"
                >
                  Return to Sign In
                </button>
              </p>
            </>
          )}
        </div>
      </div>

      {/* Local Google Account Picker Modal (when Firebase keys are not yet connected) */}
      {googleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-[#0F1E1C]/10">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <GoogleIcon />
                <h3 className="font-semibold text-base text-[#0F1E1C]">
                  Choose a Google account
                </h3>
              </div>
              <button
                onClick={() => setGoogleModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#0F1E1C]/5 text-[#0F1E1C]/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#0F1E1C]/60 mb-4">
              Sign in to <strong>Yatrivora</strong> with one click, enter your Gmail address, or connect Firebase for live Google OAuth.
            </p>

            <div className="space-y-2 mb-4">
              {GOOGLE_DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  onClick={() => completeLocalGoogleAuth(acc.email, acc.name, acc.color)}
                  className="w-full flex items-center gap-3 p-3 rounded-2xl border border-[#0F1E1C]/10 hover:border-[#0F1E1C]/25 hover:bg-[#FAF8F5] text-left transition-colors cursor-pointer"
                >
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold text-sm shrink-0"
                    style={{ backgroundColor: acc.color }}
                  >
                    {acc.name[0]}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F1E1C] truncate">{acc.name}</p>
                    <p className="text-xs text-[#0F1E1C]/60 truncate">{acc.email}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="border-t border-[#0F1E1C]/10 pt-3">
              <label className="block text-[11px] font-semibold text-[#0F1E1C]/70 mb-1.5">
                Or use another Google email
              </label>
              <div className="flex gap-2">
                <input
                  type="email"
                  value={customGoogleEmail}
                  onChange={(e) => setCustomGoogleEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="flex-1 px-3 py-2 rounded-xl border border-[#0F1E1C]/15 text-xs focus:outline-none focus:ring-2 focus:ring-[#4285F4]/40"
                />
                <button
                  type="button"
                  onClick={() => completeLocalGoogleAuth(customGoogleEmail)}
                  className="px-3.5 py-2 rounded-xl bg-[#0F1E1C] text-white text-xs font-semibold hover:bg-[#19302D] cursor-pointer"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
