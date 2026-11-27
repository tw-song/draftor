import { describe, expect, it } from 'vitest'
import { promptsForTitle } from './prompts'

describe('section prompts', () => {
  it('asks for a specific job, the title, and a concrete result', () => {
    expect(promptsForTitle('Summary:')?.paragraph).toBe('The specific job you are applying for')
    expect(promptsForTitle('Experience:')?.entryLead).toBe('Job title')
    expect(promptsForTitle('Experience:')?.bullets?.[1]).toBe('A concrete result, not a personal trait')
    expect(promptsForTitle('Skills:')?.chips?.[0]).toBe('Skill the posting names')
    expect(promptsForTitle('Education:')?.lineLead).toBe('Degree and field')
    expect(promptsForTitle('Signature:')?.paragraphs).toEqual(['Sincerely,', 'Your name'])
    expect(promptsForTitle('Subject:')?.paragraph).toBe('What this email is about')
    expect(promptsForTitle('Notes:')).toBeNull()
  })
})