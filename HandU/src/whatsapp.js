// The floating WhatsApp button and the quick questions it asks before a chat
// opens.
//
// Everything about that flow lives here, so changing what we ask a pilgrim — or
// what the message says once they reach WhatsApp — is one edit to `whatsappFlow`
// and nothing else. None of this is design: the sheet that shows these questions
// is styled from theme.css like the rest of the site.
//
// To add a question: push another entry into `questions` with a `key`, a short
// `label`, and the `options` to offer. To change which message opens the chat,
// edit `opening`, or the way answers are assembled in `compose`.

import { company } from './catalog.js'

export const whatsappFlow = {
  // The sheet's own copy.
  title: 'Chat with us on WhatsApp',
  intro: 'Tell us what you need and we will reply on WhatsApp, usually within minutes.',

  // The message used when a visitor skips the questions or opens a plain link.
  opening: 'Assalamu alaikum, I would like to know more about your Hajj and Umrah packages.',

  // Asked in order. Keep each to one short line — this is a sheet on a phone.
  questions: [
    {
      key: 'trip',
      label: 'What are you planning?',
      options: ['Umrah', 'Hajj', 'A group departure', 'Not sure yet'],
    },
    {
      key: 'when',
      label: 'When would you like to travel?',
      options: ['As soon as possible', 'Within 3 months', 'Later this year', 'Still deciding'],
    },
    {
      key: 'party',
      label: 'How many are travelling?',
      options: ['Just me', '2 people', '3–5 people', '6 or more'],
    },
  ],

  /* How the answers become the first message. Only questions the visitor
     actually answered are included, so skipping one never leaves a gap. */
  compose(answers = {}) {
    const asked = this.questions.filter(q => answers[q.key])
    if (!asked.length) return this.opening
    return [
      'Assalamu alaikum, I would like to ask about your packages.',
      ...asked.map(q => `• ${q.label} ${answers[q.key]}`),
    ].join('\n')
  },
}

// A chat link. `message` overrides the flow's opening message.
export function waUrl(message) {
  const text = message || whatsappFlow.opening
  return `https://wa.me/${company.whatsapp}?text=${encodeURIComponent(text)}`
}
