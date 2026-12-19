import { describe, expect, it } from 'vitest'
import { emailProblem, SIGN_UP_PROVIDERS } from './email.ts'

describe('emailProblem', () => {
  it.each(['asha@gmail.com', 'a.b+tag@mail.example.co.in', ' priya_k@outlook.com ', 'x@sub-domain.org', 'o\'neil@test.com'])('accepts %s', (a) => {
    expect(emailProblem(a)).toBeNull()
  })

  it.each([
    'asha@test',
    'asha@mail.c',
    'asha@mail.123',
    'asha@.com',
    'asha@com.',
    'asha@mail..com',
    'asha@-mail.com',
    'asha@mail-.com',
    'asha@@gmail.com',
    'asha@gmail.com@x.com',
    '@gmail.com',
    'asha@',
    'asha',
    'as ha@gmail.com',
    'asha@gm ail.com',
    '.asha@gmail.com',
    'asha.@gmail.com',
    'as..ha@gmail.com',
    'asha@gmail.com,',
    'asha@gmail.c_m',
    `${'a'.repeat(65)}@gmail.com`,
    `asha@${'a'.repeat(64)}.com`,
  ])('refuses %s', (a) => {
    expect(emailProblem(a)).not.toBeNull()
  })

  it('refuses empty and spaces with the enter-your-email message', () => {
    expect(emailProblem('')).toBe('Enter your email.')
    expect(emailProblem('   ')).toBe('Enter your email.')
  })

  it('refuses an address longer than 254 characters', () => {
    expect(emailProblem(`a@${('b'.repeat(60) + '.').repeat(4)}com`)).toBeNull()
    expect(emailProblem(`a@${('b'.repeat(60) + '.').repeat(5)}com`)).not.toBeNull()
  })
})

describe('creating an account', () => {
  const up = { signUp: true }
  it.each(['asha@gmail.com', 'Asha.K@GMAIL.com', 'a@outlook.com', 'a@yahoo.co.in', 'a@icloud.com', 'a@proton.me'])('accepts %s', (a) => {
    expect(emailProblem(a, up)).toBeNull()
  })
  it.each(['test@example.com', 'a@test.com', 'a@example.org', 'a@mailinator.com', 'a@company.com', 'a@gmail.co', 'a@mail.gmail.com', 'a@gmail.com.evil.io'])('refuses %s', (a) => {
    expect(emailProblem(a, up)).toBe('Enter a valid email.')
  })
  it('still gives the shape message first for a broken address', () => {
    expect(emailProblem('asha@gmail', up)).toBe('Enter a valid email.')
  })
  it('only checks the provider when creating an account, so older accounts can still sign in', () => {
    expect(emailProblem('a-test@example.com')).toBeNull()
  })
  it('lists only lower-case providers', () => {
    for (const p of SIGN_UP_PROVIDERS) expect(p).toBe(p.toLowerCase())
  })
})
