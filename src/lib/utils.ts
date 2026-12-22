import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatEventDate(isoDate: string, timeZone: string): string {
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat("ar-AE", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    numberingSystem: "latn",
  }).format(date);
}

export function formatEventTime(isoDate: string, timeZone: string): string {
  const date = new Date(isoDate);
  return new Intl.DateTimeFormat("ar-AE", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    numberingSystem: "latn",
  }).format(date);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("ar-AE", {
    numberingSystem: "latn",
  }).format(value);
}
