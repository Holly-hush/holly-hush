import { LIMITS, isCharacterId } from '@holly-hush/shared'
import { ServiceError } from '../errors.ts'

/** A trimmed string whose length (in characters) is within the limits. Anything else is VALIDATION_FAILED. */
export function boundedText(value: unknown, limits: { min: number; max: number }): string {
  if (typeof value !== 'string') throw new ServiceError('VALIDATION_FAILED')
  const text = value.trim()
  const length = [...text].length
  if (length < limits.min || length > limits.max) throw new ServiceError('VALIDATION_FAILED')
  return text
}

export function budget(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new ServiceError('VALIDATION_FAILED')
  if (value < LIMITS.budgetInr.min || value > LIMITS.budgetInr.max) throw new ServiceError('VALIDATION_FAILED')
  return value
}

/** A real calendar date written YYYY-MM-DD. */
export function isoDate(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new ServiceError('VALIDATION_FAILED')
  const parsed = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new ServiceError('VALIDATION_FAILED')
  }
  return value
}

export function wishlistItems(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > LIMITS.wishlistItems.max) throw new ServiceError('VALIDATION_FAILED')
  return (value as unknown[]).map((item) => boundedText(item, LIMITS.wishlistItemLength))
}

/** One of the fixed character ids, or null to clear it. Anything else is VALIDATION_FAILED. */
export function characterChoice(value: unknown): string | null {
  if (value === null) return null
  if (!isCharacterId(value)) throw new ServiceError('VALIDATION_FAILED')
  return value
}
