/** Số ngày trước khi hết hạn được coi là "sắp hết hạn" */
export const EXPIRING_SOON_THRESHOLD_DAYS = 3;

/**
 * Trạng thái động tính từ expiresAt — không lưu trong DB.
 * FE dùng để highlight: xanh / vàng / đỏ.
 */
export type FreshnessStatus = 'FRESH' | 'EXPIRING_SOON' | 'EXPIRED';

export interface FreshnessInfo {
  freshness: FreshnessStatus;
  daysRemaining: number;
}

/**
 * Tính freshness từ expiresAt
 * daysRemaining > 3   → FRESH
 * 0 <= daysRemaining <= 3 → EXPIRING_SOON
 * daysRemaining < 0   → EXPIRED
 */
export function computeFreshness(
  expiresAt: Date,
  now: Date = new Date(),
): FreshnessInfo {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const diffMs = expiresAt.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

  let freshness: FreshnessStatus;
  if (daysRemaining < 0) freshness = 'EXPIRED';
  else if (daysRemaining <= EXPIRING_SOON_THRESHOLD_DAYS)
    freshness = 'EXPIRING_SOON';
  else freshness = 'FRESH';

  return { freshness, daysRemaining };
}
