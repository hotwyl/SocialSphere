import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Combina classes condicionalmente evitando conflitos do Tailwind CSS 4. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
