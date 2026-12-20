import { z } from 'zod';
import { areaName } from './common.js';

const MAX_FARE = 9999.99;

// An untouched search field arrives as "", which Number() would turn into a fare of 0.
function optionalFilter(schema) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema.optional());
}

const fare = z.coerce
  .number({ error: 'Enter the fare as a number.' })
  .min(0, { error: 'Fares cannot be negative.' })
  .max(MAX_FARE, { error: 'That fare is too high.' });

const mode = z.enum(['trotro', 'shared_taxi', 'bus'], {
  error: 'Choose trotro, shared_taxi or bus.',
});

const placeSearch = z.string({ error: 'Enter one place name.' }).trim().max(80);

export const routeSearchSchema = z
  .object({
    origin: optionalFilter(placeSearch),
    destination: optionalFilter(placeSearch),
    mode: optionalFilter(mode),
    minFare: optionalFilter(fare),
    maxFare: optionalFilter(fare),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    ({ minFare, maxFare }) => minFare === undefined || maxFare === undefined || minFare <= maxFare,
    { path: ['maxFare'], error: 'The highest fare must not be below the lowest fare.' },
  );

export const routeInputSchema = z.object({
  origin: areaName,
  destination: areaName,
  mode,
  fareGhs: z
    .number({ error: 'Enter the fare as a number.' })
    .min(0.01, { error: 'The fare must be more than 0.' })
    .max(MAX_FARE, { error: 'That fare is too high.' }),
  travelMinutes: z
    .number({ error: 'Enter the travel time in minutes.' })
    .int({ error: 'Enter the travel time in whole minutes.' })
    .min(1, { error: 'The travel time must be at least 1 minute.' })
    .max(300, { error: 'The travel time can be at most 300 minutes.' }),
  peakNote: z
    .string({ error: 'Describe the delays at peak hours.' })
    .trim()
    .min(1, { error: 'Describe the delays at peak hours.' })
    .max(500, { error: 'Peak-hour notes can be at most 500 characters.' }),
});
