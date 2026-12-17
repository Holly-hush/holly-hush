import { describe, expect, it } from 'vitest'
import { SHARED_PACKAGE_NAME } from './index.ts'

describe('shared package', () => {
  it('is wired into the workspace', () => {
    expect(SHARED_PACKAGE_NAME).toBe('@holly-hush/shared')
  })
})
