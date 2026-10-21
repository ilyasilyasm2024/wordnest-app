/**
 * Statistics (pure): totals by learning status, activity per day, accuracy, review forecast.
 * Days are local calendar days (see `features/streak`); the time-zone offset is injectable.
 */
import type { ProgressState, Rating } from '@/db/schema';
import {
  addDays,
  countByLocalDay,
  localDayKey,
  type DayKey,
  type TimeZoneOffset,
} from '@/features/streak/streak';

/** A word counts as mastered once every direction waits at least this many days. */
export const MASTERED_INTERVAL_DAYS = 21;

export type CardStatus = 'new' | 'learning' | 'mastered';
export type ProgressRow = { cardId: string; state: ProgressState; intervalDays: number };
export type ReviewRow = { reviewedAt: Date; rating: Rating; deckId: string };

/** A card's status from its progress rows (one per studied direction). */
export function cardStatus(rows: readonly Omit<ProgressRow, 'cardId'>[]): CardStatus {
  if (rows.every((row) => row.state === 'new')) return 'new';
  const mastered = rows.every(
    (row) => row.state === 'review' && row.intervalDays >= MASTERED_INTERVAL_DAYS,
  );
  return mastered ? 'mastered' : 'learning';
}

export type StatusTotals = Record<CardStatus, number> & { total: number };

export function statusTotals(rows: readonly ProgressRow[]): StatusTotals {
  const byCard = new Map<string, ProgressRow[]>();
  for (const row of rows) byCard.set(row.cardId, [...(byCard.get(row.cardId) ?? []), row]);
  const totals: StatusTotals = { total: byCard.size, new: 0, learning: 0, mastered: 0 };
  for (const cardRows of byCard.values()) totals[cardStatus(cardRows)] += 1;
  return totals;
}

const isCorrect = (rating: Rating) => rating === 'good' || rating === 'easy';

export type Accuracy = { total: number; correct: number; percent: number | null };

/** Share of Good/Easy answers (null without answers). */
export function accuracy(reviews: readonly Pick<ReviewRow, 'rating'>[]): Accuracy {
  const correct = reviews.filter((review) => isCorrect(review.rating)).length;
  const total = reviews.length;
  return { total, correct, percent: total ? Math.round((correct / total) * 100) : null };
}

/** Accuracy per deck id. */
export function accuracyByDeck(reviews: readonly ReviewRow[]): Map<string, Accuracy> {
  const grouped = new Map<string, ReviewRow[]>();
  for (const review of reviews) {
    grouped.set(review.deckId, [...(grouped.get(review.deckId) ?? []), review]);
  }
  return new Map([...grouped].map(([deckId, list]) => [deckId, accuracy(list)]));
}

/** The `count` days ending today, oldest first. */
export function lastDays(now: Date, count: number, offsetOf?: TimeZoneOffset): DayKey[] {
  const today = localDayKey(now, offsetOf);
  return Array.from({ length: count }, (_, i) => addDays(today, i - count + 1));
}

export type DayActivity = { day: DayKey; count: number; accuracy: number | null };

/** Answers and accuracy for each of the last `days` days, oldest first. */
export function reviewsPerDay(
  reviews: readonly ReviewRow[],
  now: Date,
  days = 30,
  offsetOf?: TimeZoneOffset,
): DayActivity[] {
  const byDay = new Map<DayKey, ReviewRow[]>();
  for (const review of reviews) {
    const key = localDayKey(review.reviewedAt, offsetOf);
    byDay.set(key, [...(byDay.get(key) ?? []), review]);
  }
  return lastDays(now, days, offsetOf).map((day) => {
    const list = byDay.get(day) ?? [];
    return { day, count: list.length, accuracy: accuracy(list).percent };
  });
}

export type HeatLevel = 0 | 1 | 2 | 3 | 4;
export type HeatDay = { day: DayKey; count: number; level: HeatLevel };

/**
 * Activity for the last `weeks` × 7 days, as columns of 7 consecutive days (the last column ends
 * today). Level 0 = no answers, 1–4 = quarters of the busiest day.
 */
export function heatmap(
  reviews: readonly Pick<ReviewRow, 'reviewedAt'>[],
  now: Date,
  weeks = 13,
  offsetOf?: TimeZoneOffset,
): HeatDay[][] {
  const counts = countByLocalDay(
    reviews.map((review) => review.reviewedAt),
    offsetOf,
  );
  const days = lastDays(now, weeks * 7, offsetOf);
  const max = Math.max(0, ...days.map((day) => counts.get(day) ?? 0));
  const cells = days.map((day): HeatDay => {
    const count = counts.get(day) ?? 0;
    const level = (count === 0 ? 0 : Math.max(1, Math.ceil((count / max) * 4))) as HeatLevel;
    return { day, count, level };
  });
  return Array.from({ length: weeks }, (_, week) => cells.slice(week * 7, week * 7 + 7));
}

export type ForecastDay = { day: DayKey; count: number };

/**
 * Reviews due on each of the next `days` days, starting today. Overdue reviews count for today.
 * Pass the due dates of studied (not new) progress rows.
 */
export function forecast(
  dueDates: readonly Date[],
  now: Date,
  days = 14,
  offsetOf?: TimeZoneOffset,
): ForecastDay[] {
  const today = localDayKey(now, offsetOf);
  const keys = Array.from({ length: days }, (_, i) => addDays(today, i));
  const counts = new Map(keys.map((key) => [key, 0]));
  for (const due of dueDates) {
    const key = due <= now ? today : localDayKey(due, offsetOf);
    if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return keys.map((day) => ({ day, count: counts.get(day) ?? 0 }));
}
