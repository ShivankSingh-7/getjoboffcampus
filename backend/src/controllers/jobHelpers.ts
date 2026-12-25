import { AppError, NotFoundError } from '../utils/errors.js';

export { NotFoundError };

export class GoneErrorFallback extends AppError {
  constructor(message = 'This job is no longer accepting applications.') {
    super(410, 'JOB_EXPIRED', message);
  }
}
