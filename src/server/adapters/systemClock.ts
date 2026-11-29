/** System clock adapter — wraps Date construction so domain tests can inject a fake. */

export interface Clock {
  now(): Date;
}

/** Real system clock. */
export class SystemClock implements Clock {
  /** Returns the current moment as a Date. */
  now(): Date {
    return new Date();
  }
}
