import { describe, expect, it } from 'vitest'
import { ANIMALS, animalFor, animalsFor } from './avatars.ts'

describe('avatars', () => {
  it('gives the same animal for the same name, ignoring case and spaces', () => {
    expect(animalFor('Mia')).toBe(animalFor('  mia '))
  })

  it('never repeats an animal inside one group while there are free ones', () => {
    const names = ['Mia', 'Theo', 'Ivy', 'Leo', 'Ruby', 'Asha', 'Ravi', 'Meera', 'Kabir', 'Zoya', 'Dev', 'Nina']
    const animals = animalsFor(names)
    expect(new Set(animals).size).toBe(names.length)
  })

  it('keeps going past the number of animals', () => {
    const names = Array.from({ length: ANIMALS.length + 3 }, (_, i) => `Person ${i}`)
    expect(animalsFor(names)).toHaveLength(names.length)
  })

  it('is stable for a group in a given order', () => {
    expect(animalsFor(['Mia', 'Theo', 'Ivy'])).toEqual(animalsFor(['Mia', 'Theo', 'Ivy']))
  })
})
