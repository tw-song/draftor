export type PromptKind = 'summary' | 'skills' | 'experience' | 'projects' | 'education' | 'signature' | 'to' | 'subject' | 'message'

export type SectionPrompts = {
  kind: PromptKind
  hint?: string
  paragraph?: string
  paragraphs?: readonly string[]
  lineLead?: string
  lineRest?: string
  chips?: readonly string[]
  entryLead?: string
  entryRest?: string
  bullets?: readonly string[]
}

const PROMPTS: Record<string, SectionPrompts> = {
  summary: {
    kind: 'summary',
    paragraph: 'The specific job you are applying for',
    hint: 'Name that job. Reviewers chose a specific target over a vague goal.',
  },
  skills: {
    kind: 'skills',
    lineLead: 'For this role',
    chips: ['Skill the posting names', 'The next closest skill', 'A tool used in that work'],
    hint: 'Use the words from the posting, in context. Put the closest match first.',
  },
  experience: {
    kind: 'experience',
    entryLead: 'Job title',
    entryRest: 'Employer | dates',
    bullets: [
      'Relevant work from this job, in one short line',
      'A concrete result, not a personal trait',
      'Another result from the same job',
    ],
    hint: 'The job title is read first, then whether the work matches and the dates continue.',
  },
  projects: {
    kind: 'projects',
    entryLead: 'Name of the work',
    entryRest: 'Who it was for',
    bullets: [
      'A concrete outcome, in one short line',
      'The job-related problem it addressed',
      'Tools, named inside that work',
    ],
    hint: 'Count this as relevant work. One outcome per line, with tools named in the work.',
  },
  education: {
    kind: 'education',
    lineLead: 'Degree and field',
    lineRest: 'School',
    hint: 'Name the degree and school. Add a GPA of 3.0 or higher only as a new graduate.',
  },
  signature: {
    kind: 'signature',
    paragraphs: ['Sincerely,', 'Your name'],
    hint: 'The closing goes first, then your name. Add a photo or signature, or create one here.',
  },
  to: {
    kind: 'to',
    paragraph: 'name@example.com',
    hint: 'Add addresses here, or leave this blank and add people in your mail app.',
  },
  subject: {
    kind: 'subject',
    paragraph: 'What this email is about',
    hint: 'One line. The same subject goes out with every copy.',
  },
  message: {
    kind: 'message',
    paragraph: 'The note each person should read',
    hint: 'Write it once. The downloaded draft keeps this wording.',
  },
}

export function promptsForTitle(title: string): SectionPrompts | null {
  const key = title.toLowerCase().replace(/:$/, '').trim()
  return PROMPTS[key] ?? null
}
