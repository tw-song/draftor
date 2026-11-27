export type Emoji = {
  char: string
  name: string
  words: string
}

export type EmojiGroup = {
  id: string
  label: string
  emojis: readonly Emoji[]
}

export const EMOJI_GROUPS: readonly EmojiGroup[] = [
  {
    id: 'smileys',
    label: 'Smileys',
    emojis: [
      { char: '😀', name: 'Grinning face', words: 'smile happy' },
      { char: '😁', name: 'Beaming face', words: 'smile happy grin' },
      { char: '😂', name: 'Face with tears of joy', words: 'laugh lol funny' },
      { char: '🙂', name: 'Slightly smiling face', words: 'smile' },
      { char: '😉', name: 'Winking face', words: 'wink' },
      { char: '😊', name: 'Smiling face with smiling eyes', words: 'smile blush happy' },
      { char: '😍', name: 'Smiling face with heart-eyes', words: 'love heart' },
      { char: '😎', name: 'Smiling face with sunglasses', words: 'cool' },
      { char: '🤔', name: 'Thinking face', words: 'think hmm' },
      { char: '😐', name: 'Neutral face', words: 'straight' },
      { char: '😅', name: 'Grinning face with sweat', words: 'nervous relief' },
      { char: '😢', name: 'Crying face', words: 'sad tear' },
    ],
  },
  {
    id: 'gestures',
    label: 'Gestures',
    emojis: [
      { char: '👍', name: 'Thumbs up', words: 'yes like ok good' },
      { char: '👎', name: 'Thumbs down', words: 'no dislike' },
      { char: '👋', name: 'Waving hand', words: 'hello hi bye wave' },
      { char: '🙏', name: 'Folded hands', words: 'please thanks thank you pray' },
      { char: '👏', name: 'Clapping hands', words: 'applause bravo' },
      { char: '🤝', name: 'Handshake', words: 'deal agree' },
      { char: '✌️', name: 'Victory hand', words: 'peace' },
      { char: '👌', name: 'OK hand', words: 'ok okay' },
      { char: '💪', name: 'Flexed biceps', words: 'strong' },
      { char: '✍️', name: 'Writing hand', words: 'write sign' },
    ],
  },
  {
    id: 'hearts',
    label: 'Hearts',
    emojis: [
      { char: '❤️', name: 'Red heart', words: 'love heart' },
      { char: '🧡', name: 'Orange heart', words: 'love heart' },
      { char: '💛', name: 'Yellow heart', words: 'love heart' },
      { char: '💚', name: 'Green heart', words: 'love heart' },
      { char: '💙', name: 'Blue heart', words: 'love heart' },
      { char: '💜', name: 'Purple heart', words: 'love heart' },
      { char: '🖤', name: 'Black heart', words: 'love heart' },
      { char: '🤍', name: 'White heart', words: 'love heart' },
      { char: '💔', name: 'Broken heart', words: 'heartbreak sad' },
      { char: '✨', name: 'Sparkles', words: 'star shine' },
    ],
  },
  {
    id: 'work',
    label: 'Work',
    emojis: [
      { char: '✅', name: 'Check mark button', words: 'yes done check' },
      { char: '❌', name: 'Cross mark', words: 'no cancel' },
      { char: '⭐', name: 'Star', words: 'favorite' },
      { char: '📌', name: 'Pushpin', words: 'pin note' },
      { char: '📎', name: 'Paperclip', words: 'attach file' },
      { char: '📁', name: 'File folder', words: 'folder' },
      { char: '📝', name: 'Memo', words: 'note write' },
      { char: '📅', name: 'Calendar', words: 'date schedule' },
      { char: '📧', name: 'E-mail', words: 'email mail letter' },
      { char: '💼', name: 'Briefcase', words: 'work job' },
      { char: '📞', name: 'Telephone receiver', words: 'phone call' },
      { char: '🔗', name: 'Link', words: 'url chain' },
    ],
  },
  {
    id: 'celebrate',
    label: 'Celebrate',
    emojis: [
      { char: '🎉', name: 'Party popper', words: 'celebrate congrats' },
      { char: '🎊', name: 'Confetti ball', words: 'celebrate' },
      { char: '🏆', name: 'Trophy', words: 'win award' },
      { char: '🎯', name: 'Direct hit', words: 'target goal' },
      { char: '🚀', name: 'Rocket', words: 'launch' },
      { char: '🔥', name: 'Fire', words: 'hot lit' },
      { char: '💯', name: 'Hundred points', words: '100 perfect score' },
      { char: '🎁', name: 'Wrapped gift', words: 'present' },
    ],
  },
]

export function searchEmojis(query: string): Emoji[] {
  const needle = query.trim().toLowerCase()
  const all = EMOJI_GROUPS.flatMap((group) => [...group.emojis])
  if (!needle) return all
  return all.filter((emoji) => {
    const haystack = `${emoji.name} ${emoji.words}`.toLowerCase()
    return haystack.includes(needle) || emoji.char === query.trim()
  })
}
