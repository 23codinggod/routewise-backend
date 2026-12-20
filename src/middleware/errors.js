export class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

export function notFound(req, res, next) {
  next(new HttpError(404, 'No such endpoint.'));
}

// Express recognises an error handler by its four parameters, so `next` must stay.
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: { message: err.message, fields: err.fields } });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'The request body is not valid JSON.' } });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { message: 'The request is too large.' } });
  }

  console.error(err);
  res.status(500).json({ error: { message: 'Something went wrong on our side. Try again.' } });
}
