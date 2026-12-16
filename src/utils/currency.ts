import { CurrencyCode } from '../types';

const RATES_FROM_INR: Record<CurrencyCode, number> = {
  INR: 1,
  USD: 1 / 84,
  EUR: 1 / 91,
};

const SYMBOLS: Record<CurrencyCode, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
};

export function convertFromINR(amountINR: number, currency: CurrencyCode): number {
  return Math.round(amountINR * RATES_FROM_INR[currency]);
}

export function convertToINR(amount: number, currency: CurrencyCode): number {
  return Math.round(amount / RATES_FROM_INR[currency]);
}

export function formatMoneyFromINR(amountINR: number, currency: CurrencyCode): string {
  const converted = convertFromINR(amountINR, currency);
  const symbol = SYMBOLS[currency];
  return `${symbol}${converted.toLocaleString('en-IN')}`;
}

export function formatRawMoney(amount: number, currency: CurrencyCode): string {
  return `${SYMBOLS[currency]}${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getCurrencySymbol(currency: CurrencyCode): string {
  return SYMBOLS[currency];
}
