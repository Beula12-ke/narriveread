import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Escapes LIKE wildcards in user search text and wraps it as a contains pattern for .ilike(). */
export function ilikePattern(term: string): string {
  return `%${term.replace(/([\\%_])/g, "\\$1")}%`;
}
