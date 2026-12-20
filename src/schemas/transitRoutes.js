import { z } from 'zod';

const MAX_FARE = 9999.99;

// An untouched search field arrives as "", which Number() would turn into a fare of 0.
function optionalFilter(schema) {
  return z.preprocess((value) => (value === '' ? undefined : value), schema.optional());
}

const fare = z.coerce
  .number({ error: 'Enter the fare as a number.' })
  .min(0, { error: 'Fares cannot be negative.' })
  .max(MAX_FARE, { error: 'That fare is too high.' });

const placeSearch = z.string({ error: 'Enter one place name.' }).trim().max(80);

export const routeSearchSchema = z
  .object({
    origin: optionalFilter(placeSearch),
    destination: optionalFilter(placeSearch),
    mode: optionalFilter(
      z.enum(['trotro', 'shared_taxi', 'bus'], { error: 'Choose trotro, shared_taxi or bus.' }),
    ),
    minFare: optionalFilter(fare),
    maxFare: optionalFilter(fare),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine(
    ({ minFare, maxFare }) => minFare === undefined || maxFare === undefined || minFare <= maxFare,
    { path: ['maxFare'], error: 'The highest fare must not be below the lowest fare.' },
  );
