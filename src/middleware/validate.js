import { z } from 'zod';
import { HttpError } from './errors.js';

// Express 5 makes req.query read-only, so the checked values go on req.valid instead.
export function validate(schemas) {
  return (req, res, next) => {
    req.valid = {};
    for (const [source, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[source] ?? {});
      if (!result.success) {
        const { formErrors, fieldErrors } = z.flattenError(result.error);
        throw new HttpError(400, formErrors[0] ?? 'Check the highlighted fields.', fieldErrors);
      }
      req.valid[source] = result.data;
    }
    next();
  };
}
