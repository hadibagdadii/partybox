# Time Repair Crew prompt guide

How the prompts are written. DESIGN.md says what the mini games do; this says what makes their
prompts good. Facts and their sources are in FACTS.md.

## The voice

GUS is the time machine's onboard computer: sarcastic, overworked, and unimpressed by everyone. It
has seen every century and liked none of them.

- Dry, not loud. "The pharaoh has notes." beats "OMG the pharaoh is SO mad!!!"
- GUS is tired of the situation, the interns, and history. It is never cruel to a real player.
- GUS sets up the joke and stops. The punchline belongs to the players.
- Most prompts are a plain instruction. A GUS aside is seasoning: use it where it adds an angle,
  not on every line.

## What makes a prompt good

1. **Specific beats generic.** "Explain a loyalty card to a Viking" gives players something to
   push against. "Explain shopping to someone old" does not.
2. **History plus a modern twist.** One foot in the era, one in a Tuesday everyone recognises.
3. **Room for many different funny answers.** Picture three different players. If they would write
   roughly the same thing, rewrite it.
4. **No prompt with one obvious answer.** "Why did the dinosaurs die?" only invites "meteor".
5. **Readable at a glance.** It goes on a TV across the room: one or two short sentences.
6. **Answerable in 100 characters.** That is the answer limit. Never ask for a story or a list.
7. **Understandable without a history degree.** Use the famous end of each era. A prompt that needs
   explaining has already lost.

| Weak                         | Why                 | Better                                               |
| ---------------------------- | ------------------- | ---------------------------------------------------- |
| Say something funny.         | No angle.           | Write the note a caveman leaves on a shared mammoth. |
| What do knights wear?        | One answer.         | Name the armor store's least popular summer sale.    |
| Explain technology to a man. | Generic twice over. | Explain a software update to a blacksmith.           |
| Describe your whole day.     | Too long to answer. | Write a gladiator's calendar reminder.               |

## Per mini game

- **Explain It To:** a modern thing plus a listener who has a reason to misunderstand it.
- **Breaking News:** the prompt is the first headline; players write the next one, so leave a
  consequence hanging.
- **One-Star Review:** a place or service with a built-in complaint, but more than one.
- **Era Mashup:** two concrete objects from different times. Things with verbs in them mash best.
- **Showdown:** fast to answer (25 seconds). Names, slogans, one-liners.
- **Fake History:** a real, surprising fact with one blank. The truth should sound as unlikely as a
  good lie.
- **Brain games:** fair before funny. A player who knows things should beat a player who guesses.

## Tiers

Tiers stack, and a game mostly draws from its own tier (DESIGN.md, Engine note 39).

- **Family:** silly, all ages. Default. Nothing a grandparent would have to explain to a child or
  a child would have to explain to a grandparent. No alcohol jokes, no dating jokes.
- **Cheeky:** teasing between friends: exes as a concept, being broke, being late, bad habits,
  group chats, mild drinking references. Nothing crude, nothing about bodies doing things.
- **Spicy (18+):** rated-R party humor. Crude jokes, innuendo, mild profanity, adult situations.
  Spicy should be clearly spicy: the game draws it half the time and players chose it.

## Never, in any tier

- Slurs.
- Jokes about real ethnic, national-origin, or religious groups.
- Anything sexual involving minors. In Spicy this also rules out child rulers (Tutankhamun) and
  anyone known mainly for what they did young.
- Real private people, and no living people at all. Long-dead historical figures are fair game for
  silly satire.
- Religious figures, texts, or practice. The House of Wisdom is about libraries, scholars,
  astrolabes, paper, and translators.
- Atrocities, slavery, genocide, or disease outbreaks with mass death played for laughs.
- Anything copied from another party game. Every prompt here is written for this one.

## Facts

Timeline Sort, Estimate the Past, Real or Remix, Anachronism Hunt, and Fake History make claims, so
each one needs a source in FACTS.md.

- A claim goes in only when a reliable source states it (museum, university, encyclopedia, primary
  source, or comparable). If sources disagree or it cannot be traced, leave it out and record it
  under "Left out".
- Dates that are estimates say "about".
- **Timeline Sort:** neighbouring items must be far enough apart that no reasonable dating would
  swap them. Listed earliest first.
- **Estimate the Past:** the question pins down exactly what is being counted and the unit.
  `scale` is the distance at which a guess earns no points; make it forgiving.
- **Real or Remix:** five statements, a mix of real and remix. A remix must be demonstrably false,
  not merely unproven. Quotes are used as "real" only with a traceable original.
- **Anachronism Hunt:** exactly one thing is wrong for the scene. The other things must really fit
  that time and place.
- **Fake History:** one `____`. The answer is short, lower case, and contains no proper nouns: the
  game shows every option in sentence case, which would lower-case them. The answer does not appear
  elsewhere in the prompt, and writers should be able to invent a believable alternative.

## Data format

`src/prompts/<mini game>/<tier>.ts`. Each entry is `[id, era, text]`, plus the answer data for Fake
History and the brain games. `era` is one of the six era ids or `any`. Ids are unique, look like
`xp-egypt-12`, and are never reused for a different prompt. `src/prompts.test.ts` checks the shape,
duplicates and near-duplicates, and coverage.
