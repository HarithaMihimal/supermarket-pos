import { z } from 'zod';

const timeZoneSchema = z.string().min(1).refine(value => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}, 'Must be a valid IANA time zone');

export function parseTimeZone(value: string | undefined) {
  return timeZoneSchema.parse(value);
}

export function getLocalDate(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
