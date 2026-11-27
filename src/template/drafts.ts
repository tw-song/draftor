export type BlockChoice = 'paragraph' | 'line' | 'entry'

export type Recommendation = {
  id: string
  title: string
  detail: string
  child: BlockChoice
}

export type DraftKind = {
  id: string
  name: string
  summary: string
  recommendations: Recommendation[]
}

export const DRAFT_KINDS: readonly DraftKind[] = [
  {
    id: 'resume',
    name: 'Resume',
    summary: 'A short record of your work, projects, and education.',
    recommendations: [
      {
        id: 'summary',
        title: 'Summary',
        detail: 'One paragraph for the focus of the resume and the kind of work you want.',
        child: 'paragraph',
      },
      {
        id: 'skills',
        title: 'Skills',
        detail: 'A line for each group, such as languages or tools. Each item can be moved on its own.',
        child: 'line',
      },
      {
        id: 'experience',
        title: 'Experience',
        detail: 'An entry for each role, with bullets for what you did there.',
        child: 'entry',
      },
      {
        id: 'projects',
        title: 'Projects',
        detail: 'An entry for each project. Name what you built and the tools you used.',
        child: 'entry',
      },
      {
        id: 'education',
        title: 'Education',
        detail: 'A line for each school, program, or date range.',
        child: 'line',
      },
    ],
  },
  {
    id: 'letter',
    name: 'Cover letter',
    summary: 'A letter that connects your experience to one role.',
    recommendations: [
      {
        id: 'greeting',
        title: 'Greeting',
        detail: 'A short paragraph for who you are writing to.',
        child: 'paragraph',
      },
      {
        id: 'opening',
        title: 'Opening',
        detail: 'A paragraph for the role and why you are writing.',
        child: 'paragraph',
      },
      {
        id: 'examples',
        title: 'Examples',
        detail: 'An entry for each example you want to prove, with bullets for the details.',
        child: 'entry',
      },
      {
        id: 'closing',
        title: 'Closing',
        detail: 'A paragraph for the ask and how to reach you.',
        child: 'paragraph',
      },
      {
        id: 'signature',
        title: 'Signature',
        detail: 'The closing word and your name, set under the letter.',
        child: 'paragraph',
      },
    ],
  },
  {
    id: 'email-mass',
    name: 'Email mass',
    summary: 'One email you can send to many people. Download it as a draft for Outlook, Gmail, iCloud, Yahoo, and other mail apps.',
    recommendations: [
      {
        id: 'to',
        title: 'To',
        detail: 'Who receives it. Leave this blank if you will add people in your mail app.',
        child: 'paragraph',
      },
      {
        id: 'subject',
        title: 'Subject',
        detail: 'The subject line every copy uses.',
        child: 'paragraph',
      },
      {
        id: 'message',
        title: 'Message',
        detail: 'The note itself. Write the version you want each person to read.',
        child: 'paragraph',
      },
      {
        id: 'signature',
        title: 'Signature',
        detail: 'The closing word and your name, under the message.',
        child: 'paragraph',
      },
    ],
  },
  {
    id: 'notes',
    name: 'Notes',
    summary: 'A working document for topics, points, and references.',
    recommendations: [
      {
        id: 'topic',
        title: 'Topic',
        detail: 'A paragraph for the question or idea this note is about.',
        child: 'paragraph',
      },
      {
        id: 'points',
        title: 'Points',
        detail: 'An entry for each point, with bullets you can reorder.',
        child: 'entry',
      },
      {
        id: 'references',
        title: 'References',
        detail: 'A line for each source, link, or name you want to keep.',
        child: 'line',
      },
    ],
  },
  {
    id: 'blank',
    name: 'Blank',
    summary: 'An empty page. Add only the blocks you need.',
    recommendations: [],
  },
]

export const SHARED_TIPS: readonly { title: string; detail: string }[] = [
  {
    title: 'Header',
    detail: 'Every draft starts with a title, a contact line, and links. Leave any of them empty.',
  },
  {
    title: 'Blocks you can move',
    detail: 'Sections, entries, lines, and items inside a line can be dragged. An entry can move into another section.',
  },
  {
    title: 'Templates',
    detail: 'Copy a bubble into the library, edit it there, and paste it into another draft.',
  },
  {
    title: 'Pages',
    detail: 'Use 1 page when the draft should fit a single letter sheet, or More pages when it should continue.',
  },
]

export function draftKindById(id: string): DraftKind {
  return DRAFT_KINDS.find((kind) => kind.id === id) ?? DRAFT_KINDS[0]
}
