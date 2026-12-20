import { HttpError } from '../middleware/errors.js';

// The database decides whether two places are the same, because it ignores letter case
// and an edit may send only one of the two.
export function explainRouteError(error) {
  if (error.constraint === 'routes_check') {
    return new HttpError(400, 'Check the highlighted fields.', {
      destination: ['The destination must be different from the origin.'],
    });
  }
  return error;
}
