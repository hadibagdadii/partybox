# Time Repair Crew

## Overview

Time Repair Crew is Partybox's third game: a board game with funny creative mini games, for 3 to 20 players, running about an hour. Game id: timecrew.

**The plot.** The Chrono Agency's time machine blew a fuse during a live demo and scrambled history. Cleopatra has a podcast, dinosaurs run a bank, and the Vikings discovered customer service. The players are the Agency's newest interns, sent across the timeline to repair the damage. The machine's onboard computer, GUS, narrates as the herald: sarcastic, overworked, and unimpressed by everyone.

**The goal.** Repair anomalies to earn Fix Tokens. Whoever holds the most Fix Tokens when the machine finishes rebooting becomes Director of the Agency.

**How an hour plays out.** A game is 12 rounds by default (host options: 8, 12, or 15 rounds for about 40, 60, or 75 minutes). Each round takes about 5 minutes:

1. Jump (about 1 min, luck). Everyone rolls on their phone at the same time. Pawns move together on the TV, and space effects resolve.
2. Mission (about 3 min, skill). Everyone plays one mini game at once. Placement pays chronons, the game's coins.
3. Repair (about 30 s, strategy). Players who reach the active anomaly with enough chronons buy a Fix Token. The anomaly then jumps to a new era.

Rounds 4 and 8 open with a Paradox Event, a table-wide twist like "Everyone swaps eras" or "Chronon prices double." The final round is followed by the Timeline Audit, which awards bonus Fix Tokens before the winner is revealed.

## Scaling from 3 to 20 players

Nothing in a round waits on players one at a time, so 20 players take about as long as 5. The host picks the mode in the lobby.

**Everyone acts at once.** All players roll together, and their pawns move together. Each space type resolves in one batch on the TV ("4 interns hit Wormholes"), not player by player. A fork in the path asks every affected phone at the same time, with a 10-second timer that picks a random path if nobody answers.

**Solo mode (default).** Every player has their own pawn, chronons, and Fix Tokens. Pawns sharing a space fan out so all 20 stay visible.

**Crew mode (host option, 6 or more players).** Players are dealt into crews of 2 to 4 (the host can reshuffle in the lobby). A crew shares one pawn, one chronon purse, and one Fix Token count, and the crew rotates who rolls. In creative mini games, each member writes an answer, the crew picks its favorite in a quick private vote, and only that one goes to the table. Brain games use the crew's best score.

**Voting at scale:**

- 3 to 8 players or crews: head-to-head. Every prompt goes to 2 players, everyone else votes.
- 9 to 20: gallery. 6 featured head-to-head matchups, then a grid of all other answers where everyone hands out 3 stars.

You can never vote for your own answer, or your own crew's. Each mini game has a hard timer, so one slow player can't stall the others.

## The board

The board is a loop through six eras, about 8 spaces each (48 total), with two shortcut forks. Each era has its own look and flavors that era's prompts.

- Dinosaur Age (jungle, volcanoes). Example anomaly: a T. rex opened a bank and is denying loans.
- Ancient Egypt (desert, pyramids). Example: the pharaoh's pyramid is now a gym.
- House of Wisdom, Baghdad (libraries, astrolabes). Example: a scholar invented autocorrect and it's ruining everything.
- Medieval Europe (castles, jousting). Example: knights unionized and are on strike.
- Wild West (saloons, tumbleweeds). Example: every duel is now a dance battle.
- Far Future (neon, robots). Example: robots are nostalgic for dial-up internet.

The anomaly sits on one space at a time and moves to a random era after each repair. Reaching it with 20 chronons buys one Fix Token, and you can pass it mid-roll and still buy. Several players reaching it in one round can each buy.

**Spaces:**

- Chronon: +3 chronons (40% of spaces)
- Glitch: -3 chronons (15%)
- Wormhole: teleport to a random era (10%)
- Gadget Shop: buy one item (10%)
- Paradox: swap chronons with a random player (5%)
- Duel: challenge any player to a 1v1 at the end of the mission (10%)
- GUS Says: a random event card (10%)

**Items** (hold up to 3, bought at Gadget Shops or won):

- Rewind (5): reroll your dice
- Fast Forward (6): add 3 to your roll
- Freeze Ray (8): a chosen player skips their next jump
- Pickpocket of the Ages (8): steal 5 chronons from a chosen player
- Butterfly Net (12): move the anomaly to the era of your choice
- Double Down (10): your next mission payout is doubled

**Catch-up.** The bottom third of the standings rolls 1d8 instead of 1d6, and gets better odds on GUS Says cards and item drops.

**Mission payouts:** 1st 10, 2nd 7, 3rd 5, everyone who submitted 2. Crews are paid as one.

## Mini games

Ten mini games in three families. The game alternates creative and brain missions and never repeats a mini game until most have been played. Every mini game takes its prompts from the era the anomaly is in.

**Creative** (players vote):

- Explain It To...: explain a modern thing to a historical figure in one sentence ("Explain Wi-Fi to a pharaoh.")
- Breaking News: write the next headline after a scrambled event ("BREAKING: Knights discover group chats.")
- One-Star Review: review a historical place like an angry tourist ("Review the Colosseum's food court.")
- Fake History: a real odd fact with a blank. Everyone writes a fake answer, then everyone tries to pick the real one. You score for fooling people and for finding the truth.
- Era Mashup: pitch an invention combining items from two eras ("A sundial plus a smartphone.")

**Brain** (scored automatically):

- Timeline Sort: drag 4 inventions or events into order. Accuracy first, speed breaks ties.
- Estimate the Past: a number question. Closest guess wins, with partial credit by distance.
- Real or Remix: a quote or fact: real, or GUS's fake? 5 rapid questions.
- Anachronism Hunt: a short scene description with one thing that doesn't belong. Find it fastest.

**Duel** (1v1, from Duel spaces):

- Showdown: both duelists answer the same creative prompt and everyone else votes. The winner takes 6 chronons from the loser. All of a round's duels write at the same time (25 s), then their votes run back to back (12 s each). At most 3 duels a round; extra Duel landings get 3 chronons instead.

**Fair play rules:** answers stay anonymous until the votes are in; hard timers (60 to 90 s to write, 30 s to vote); late or blank answers get the 2-chronon participation payout only; the host can hide any answer on the TV.

## Prompt packs

All prompts are hand-written data files in the repo. The host picks a tone in the lobby.

- Family: silly, all ages. Default. Target 400+.
- Cheeky: teasing between friends, nothing crude. Target 300+.
- Spicy (18+): rated-R party humor. Off by default, needs confirmation. Target 200+.

Tiers stack: Cheeky draws from Family plus Cheeky; Spicy draws from all three.

**Spicy guardrails:** turning Spicy on asks the host to confirm everyone is 18+, and the TV lobby shows an 18+ badge. Spicy prompts can be crude, use innuendo and mild profanity, and cover adult situations. They never include slurs, jokes aimed at real ethnic or religious groups, anything sexual involving minors, or real private people. Historical figures are fair game for silly satire.

**Player answers:** in Family mode a word filter masks profanity before it reaches the TV; in every mode the host can hide any answer with one tap; answers are capped at 100 characters.

**Prompt format:** id, mini game, era (or any), tier, text; plus answer data for Fake History, Real or Remix, and brain prompts. No repeats within a room until that pool runs dry.

## The ending

After the last round, GUS announces the machine is rebooting and runs the Timeline Audit: 3 bonus awards picked at random from a pool of 8 and revealed one at a time, each worth 1 Fix Token:

- Crowd Favorite: most votes received
- Big Brain: best total in brain missions
- Frequent Flyer: most Wormholes taken
- Big Spender: most chronons spent
- Menace to History: most items used on other players
- Duelist: most duels won
- Unlucky Intern: most Glitch spaces landed on
- Ghost Writer: most players fooled in Fake History

The winner has the most Fix Tokens, with chronons as the tiebreak, and becomes Director of the Agency. Play again keeps the room, players, and options and starts a fresh timeline.

---

## Engine notes

Rulings for cases the design above leaves open. The engine and tests follow them; change this file first when a rule changes. "Contestant" means a player in solo mode and a crew in crew mode.

### Board

1. The loop runs the eras in the order listed. Space ids are `<era>-<n>` and never change, with era ids `dinosaur`, `egypt`, `baghdad`, `medieval`, `wildwest`, `future`.
2. The forks are in Egypt and the Wild West: at space 3 you take the long way (4, 5, 6) or the shortcut (`<era>-s1`); both rejoin at space 7. Those eras have spaces 1 to 7 plus `s1`; the others have 1 to 8.
3. The 48 spaces are 19 Chronon, 7 Glitch, 5 Wormhole, 5 Gadget Shop, 2 Paradox, 5 Duel and 5 GUS Says.
4. Everyone starts on `dinosaur-1` with 0 chronons. The anomaly starts on a random space outside the Dinosaur Age.

### Rounds and timers

5. Stages: Paradox Event (rounds 4 and 8 only), roll, boost, forks, movement and space effects, space choices, mission, duels, repair. After the last repair: audit, then the end.
6. Timers are engine state. The room sends `tick` with a timestamp; the first tick after a stage opens starts its deadline, and a later tick at or past the deadline applies the stage's default. A stage ends early once everyone has acted.
7. Times: roll 15 s (then rolled for you), boost 10 s, fork 10 s (random path), space choices 15 s, duel writing 25 s, repair 30 s, Paradox Event and space results 8 s, each audit step 6 s. A stage with nothing to decide is skipped, except the repair and result displays.
8. `tick`, `hideAnswer` and `skip` come from the room only; players cannot send them.

### Anomaly and repair

9. Passing, landing on, or teleporting onto the anomaly counts as reaching it that round.
10. Repair buys automatically: each contestant that reached it and has the price buys one token. Then, if anyone bought, the anomaly moves to a random space (never a shortcut) in a different era.
11. After the purchases comes the item window, for Freeze Ray, Pickpocket, Butterfly Net and Double Down.

### Spaces

12. Space effects resolve by type, in this order: Chronon, Glitch, Wormhole, GUS Says, Paradox. Then Gadget Shop buys and Duel challenges are chosen together.
13. Only a pawn that moved this jump triggers its space. A Wormhole always leads to a different era. Arriving by Wormhole or card does not trigger the new space.
14. Chronons never go below 0; a loss takes what is there.
15. A Duel challenge that times out picks a random opponent. A Shop that times out buys nothing. A contestant holding 3 items cannot buy or receive another.
16. GUS Says cards: gain 5; lose 3; free item; move forward 3; move back 2; jump to the anomaly's era; everyone else gives you 1; lose a random item, or 2 chronons if you have none. Card moves take the long way at forks.
17. Paradox Events are drawn without repeats from: everyone swaps eras; all prices double this round (shop and Fix Token); mission payouts double this round; everyone gets a free item. "Swaps eras" moves every pawn to the matching space of another era, using one random rotation of the eras.

### Catch-up

18. A contestant is in the bottom third when at least two thirds of contestants (rounded up) are strictly ahead on Fix Tokens, then chronons. This is fixed at the start of each jump.
19. They roll 1d8, have double weight on the good GUS cards, and have even odds on free items, where everyone else mostly gets the cheap ones.

### Items

20. After rolling you may use one Rewind and one Fast Forward in the same jump.
21. Freeze Ray and Pickpocket target another contestant; a frozen one cannot be frozen again. A frozen contestant still plays missions and the repair window. Pickpocket takes up to 5.
22. Double Down stays until a mission pays you something.
23. Which items a contestant holds is private; how many is public. The one exception: the waiting list in the boost and repair stages shows who holds something playable there.

### Crews

24. There are `max(3, round(players / 3))` crews of 2 to 4. The host's reshuffle is the `crews` option; crews that do not match the players are dealt again. Crew mode with fewer than 6 players plays solo.
25. The roller changes every round. The roller makes every pawn, fork, item, shop and duel choice for the crew.
26. In the crew pick, members may pick their own answer: the no-self-vote rule applies only to table voting. Most picks wins; a tie, including no picks at all, goes to the answer submitted first. A crew with fewer than two answers skips the pick.

### Answers and voting

27. A player who sends nothing before the timer ends gets 0. A blank answer gets the 2-chronon participation payout and cannot place. A crew has submitted if any member did.
28. Head-to-head (8 or fewer contestants): everyone writes one answer, answers are paired at random (one 3-way if the number is odd), and one 30 s ballot covers every matchup that is not yours.
29. Gallery (9 or more): up to 6 matchups, then a grid. A single leftover answer joins the last matchup. Matchups and the grid are separate 30 s ballots. Stars are at most one per answer.
30. A ballot is saved as you go and finished with `final`. Every voter finishes a ballot, even with nothing to vote on, so the waiting list says nothing about who wrote what.
31. An answer's score is its votes divided by its fair share, so matchups of different sizes and the grid compare. An answer alone in its matchup scores 1 without a vote. A score of 0 cannot place. Tied scores share the higher payout, and the next place is skipped.
32. A hidden answer drops out of voting and scoring and counts as blank: participation payout only. While its ballot is open, votes for it are refunded and every voter is asked to finish again; afterwards those votes simply do not count. Payouts are made when the reveal ends, so a hide during the reveal still counts. Hiding a candidate during the crew pick restarts that crew's pick with the others; hiding the crew's chosen answer makes the crew blank.
33. Answers are at most 100 characters. Family tone masks profanity in every view.
34. The host view shows who has acted, never what they chose, and roll values only once pawns move.

### Missions and duels

35. Missions alternate creative and brain when both exist. A mission returns only after all but one of the other missions in its family have been played since.
36. Duels run after the mission. All of them write together in one 25 s stage, then each in turn gets a 12 s vote and a 6 s result. The winner takes up to 6 chronons; a tie moves nothing; a real answer beats a blank or hidden one. A duelling crew's roller writes, and duelling crews do not vote on their own duel. (T2 changed this from one duel at a time with a 15 s vote.)

### Ending

37. Audit awards nobody qualifies for (every value 0) are left out of the draw. Everyone tied for an award gets a token.
38. Most Fix Tokens wins, then most chronons; contestants still tied are co-winners.

### Prompts

39. A mission prompt comes from the anomaly's era or `any`, never from a tier above the game's tone. The tier is drawn by weight: in a Spicy game 50% spicy, 30% cheeky, 20% family; in a Cheeky game 65% cheeky, 35% family; a Family game draws family only. Within the tier every unused prompt is equally likely. If the drawn tier is used up, the next milder tier is drawn instead; if it and every milder one are used up, the nearest stronger allowed tier is. Only when every allowed prompt has been used does the pool start over. The `usedPromptIds` option carries used prompts into the next game; the room fills it when the game is registered.

### Duels at scale

40. With more than 3 Duel landings, 3 landers picked at random duel. The others get 3 chronons with the space effects and are not asked for a target.
41. One contestant can be in several duels in a round. Their writer answers each in turn inside the same 25 s, and each duel has its own prompt.
42. While duels write, the TV shows each duel's prompt and who has written, never an answer. Answers can be hidden once their duel is on screen.

### Mini games

43. Explain It To, Breaking News, One-Star Review and Era Mashup are the creative kit: 75 s to write, 20 s crew pick, 30 s ballots, 8 s reveal. Showdown is the same kit with one matchup.
44. Brain games have no writing or voting: Timeline Sort 45 s, Estimate the Past 30 s, Real or Remix 10 s a statement, Anachronism Hunt 40 s, each with a 10 s reveal. One answer per step, and no changing it.
45. The engine has no clock, so "faster" means the answer reached the room first. In a crew, every member answers and the best one counts.
46. Brain points, which feed Big Brain, are 0 to 100 by accuracy only; speed affects rank only. Hidden answers do not apply: there is no text to hide.
47. Timeline Sort accuracy is the number of pairs in the right order, 0 to 6 (0 cannot place); the earlier of two equally accurate answers ranks higher.
48. Estimate the Past ranks by distance, so the closest guess wins however far off it is, and equal distances share a rank. Points fall from 100 to 0 at the prompt's `scale`.
49. Real or Remix: one prompt is a set of 5 statements, shown one at a time in random order. Equal scores share a rank.
50. Anachronism Hunt allows one guess. Only a correct one can place, earliest first.

### Fake History

51. Write (75 s), crew pick (20 s), pick the truth (30 s), reveal (10 s). Everyone picks from one list of all the fakes plus the truth, in random order. It has no head-to-head or gallery matchups, since the truth would have to be in every one. A list of one skips the pick.
52. You cannot pick your own answer or your crew's.
53. Every option is shown in sentence case without punctuation at the end, so style gives nothing away. Identical fakes (ignoring case, punctuation and articles) merge into one option credited to each writer.
54. Writing the truth is accepted like any answer, since refusing it would reveal it. It counts as finding the truth, its writer's phone looks like any other's, and their pick fools nobody.
55. Score: 1 for each player fooled, plus 2 for finding the truth (a crew gets 2 times the share of its members who found it). Players fooled count toward Ghost Writer and as votes received. Picking counts as taking part, so a player who wrote nothing can still score.
56. Hiding an option on the list works the same for the true one as for a fake: it leaves the list, its picks are refunded, and everyone is asked to finish again. Refusing would point at the truth.

### Room

57. The room finishes a ballot for players with nothing to vote on, but only once every player still waited on is in that position, in the same step as the last real vote. Finishing them sooner would list exactly those players as done (see note 30).

58. The host can skip a stuck mission or duel stage. `skip` does exactly what the stage's timer running out would do (its default applies, then the next stage starts), at once. It is accepted only during `mission`, `duelWrite` and `duel`; any other phase is the wrong phase.

### Phones

58. A phone is told which answers (or, in Fake History's pick, which options) are its own entrant's: yours, and your crewmates' in crew mode. It marks them and never offers them for a vote. A Fake History writer who wrote the truth sees it marked like any other own entry, so the mark says nothing about which option is true.
