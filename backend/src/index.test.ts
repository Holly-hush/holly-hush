import { describe, expect, it } from 'vitest'
import { BACKEND_USES } from './index.ts'

describe('backend package', () => {
  it('can import the shared package through the workspace', () => {
    expect(BACKEND_USES).toBe('@holly-hush/shared')
  })
})
