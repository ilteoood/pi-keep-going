/** Shared types for scheduled follow-up messages. */

export type JobKind = "manual";

export type JobState = "created" | "cancelled" | "fired";

/** A single scheduled follow-up message. */
export interface Job {
  id: string;
  /** Absolute fire time, epoch milliseconds. */
  fireAt: number;
  message: string;
  kind: JobKind;
  state: JobState;
}
