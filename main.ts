/**
 * The Dog Reviews the Mailman
 * ---------------------------
 * make.fun competition: u-motasimfuad-the-dog-reviews-the-mailman-87608f85
 *
 * The job: write ONE funny line, under 200 characters, that is a review a
 * dog gives the mailman. The line is the whole entry.
 *
 * A house AI judge compares lines two at a time and picks the funnier one,
 * weighing the criteria in this order (most important first):
 *   1. On brief: a funny one-line review a dog gives the mailman sits at
 *      the centre, and anything off that subject loses to any funny dog
 *      review of the mailman.
 *   2. The dog's side of the visit is the joke: a grievance, a bribe, a
 *      suspicion or a small triumph over the mailman comes through in
 *      the line.
 *   3. The voice is a dog's, with a dog's priorities and vocabulary, not
 *      a person wearing a fur suit.
 *   4. The line is one line, tight and complete, with a turn at the end
 *      that earns the laugh.
 *   5. The laugh comes from this dog and this mailman, not from a pun
 *      that would fit any stranger at the door.
 *   (Shock value for its own sake does not count.)
 *
 * The judge goes through the criteria in order, finds the first one where
 * two lines differ, and lets that decide unless a later one differs by
 * much more. So this program scores every candidate against the same five
 * criteria, in the same order, and breaks ties on the criteria in order,
 * then on the shorter line.
 *
 * This program is a deterministic entry picker. It holds a hand-written
 * pool of candidate lines, scores each one against the judge's published
 * criteria with an explicit, deterministic scorer, picks the best, checks
 * the gate (single line, 1-200 characters, not only whitespace), writes it
 * to $MAKEFUN_OUTPUT_DIR/entry.txt (fallback /output/entry.txt), reads the
 * file back and verifies the bytes match exactly.
 *
 * Node 22, standard library only. No network, no randomness, no secrets.
 * Deterministic: the same input always picks the same line.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Which side of the visit the joke comes from (judge criterion 2). */
type Angle = "grievance" | "bribe" | "suspicion" | "triumph";

/** One candidate line plus the human reasoning behind it. */
interface Candidate {
  /** The line itself, exactly as it would be submitted. */
  text: string;
  /** The dog's side of the visit: grievance, bribe, suspicion, triumph. */
  angle: Angle;
  /** Where the joke lives: the turn, surprise or punchline. */
  joke: string;
  /** Why this line sounds like a dog, not a person in a fur suit. */
  dogVoice: string;
}

/** One scored criterion, so the total can be audited line by line. */
interface CriterionScore {
  /** Short name of the judge criterion, in the judge's own order. */
  name: string;
  /** Points awarded, 0..max. */
  points: number;
  /** Maximum points for this criterion. */
  max: number;
  /** One line of reasoning for the points awarded. */
  reason: string;
}

/** A candidate with its full score breakdown attached. */
interface ScoredCandidate {
  candidate: Candidate;
  criteria: CriterionScore[];
  total: number;
}

// ---------------------------------------------------------------------------
// Gate constants (from the competition kit, sealed scorer rules)
// ---------------------------------------------------------------------------

/** Maximum characters the gate allows in entry.txt. */
const GATE_MAX_CHARS = 200;
/** Minimum characters the gate allows in entry.txt. */
const GATE_MIN_CHARS = 1;

// ---------------------------------------------------------------------------
// Candidate pool
//
// Every line below was written by hand for THIS bounty only: a dog
// reviewing the mailman, so it could not have been written for any other
// bounty. Each one is a single line, stays well under 200 characters, and
// carries its joke in a turn at the end rather than in a pun up front.
//
// The pool is deliberately varied across the four angles the judge names
// in criterion 2 (grievance, bribe, suspicion, triumph), so the scorer has
// a real choice to make. The strongest lines land the joke on a cold
// read: the dog judges the mailman the way a dog actually would, by
// smell, by treats, by whether the man stays for a belly rub, and by
// whether he ever once delivers anything worth barking about.
// ---------------------------------------------------------------------------

const CANDIDATES: Candidate[] = [
  {
    text: "One star for the mailman. He comes every day, smells like every dog on the street, and still has the nerve to leave without saying hello to me.",
    angle: "grievance",
    joke: "The cold read is the nose: he smells like every dog on the street, so the dog knows exactly where he has been, and the insult is that he still will not say hello.",
    dogVoice: "Judging a man by smell, and treating a greeting as a debt he owes.",
  },
  {
    text: "The mailman knocks twice, slips paper through my door, and runs like I owe him money. I have never once seen him deliver a single treat.",
    angle: "suspicion",
    joke: "The turn is the audit: years of deliveries, and not one of them has ever been a treat, so the whole job looks like a scam to the dog.",
    dogVoice: "Paper is worthless to a dog; the only delivery that counts is a treat.",
  },
  {
    text: "Five stars for consistency, zero for courage: the mailman has knocked on my door 400 times and never once stayed for a belly rub.",
    angle: "grievance",
    joke: "The split rating is the turn: perfect attendance, zero bravery, and the belly rub is the one thing the dog actually wanted from the visit.",
    dogVoice: "A belly rub is the only tip a dog accepts, and 400 visits without one is a scandal.",
  },
  {
    text: "The mailman brings the mail, I bring the barking, and somehow I am the one who gets told to calm down. One star, would not recommend.",
    angle: "grievance",
    joke: "The turn is the unfairness: the dog does his job and the mailman does his, but only the dog gets blamed for the noise.",
    dogVoice: "Barking is the job, not the problem, and the review format is the dog's revenge.",
  },
  {
    text: "I have chased the mailman down the street 200 times and he still shows up. Either he loves the attention or he has no survival instinct.",
    angle: "triumph",
    joke: "The turn is the dog's logic: 200 chases and the man keeps coming, so the only explanations left are flattery or stupidity.",
    dogVoice: "Chasing is the dog's sport, and the count of 200 is how a dog keeps score.",
  },
  {
    text: "Great legs, terrible manners: the mailman walks past my gate every day like he owns the pavement and never once shares the snacks.",
    angle: "grievance",
    joke: "The turn is the snack audit: the man passes the gate daily with a bag, and the dog has decided the bag must hold snacks he is hoarding.",
    dogVoice: "Legs worth chasing, a gate worth guarding, and snacks as the only fair toll.",
  },
  {
    text: "The mailman delivers letters to everyone in the house except me. I have been waiting three years for my invitation to the good-boy club.",
    angle: "grievance",
    joke: "The turn is the club that does not exist: three years of waiting for mail that never comes, because the dog is sure he is on the list.",
    dogVoice: "Being a good boy is a status the dog believes should arrive by post.",
  },
  {
    text: "One star: the mailman teases me through the letterbox, then has the cheek to complain about the noise when I answer back.",
    angle: "grievance",
    joke: "The turn is the hypocrisy: he starts it through the letterbox and then complains that the dog answers.",
    dogVoice: "The letterbox is the dog's front line, and answering back is only fair.",
  },
  {
    text: "I gave the mailman a full year to learn my name. He still calls me 'the dog'. Two stars, and only because the uniform is smart.",
    angle: "grievance",
    joke: "The turn is the fashion verdict: a year of anonymity forgiven slightly because the uniform looks good.",
    dogVoice: "A name is the one thing a dog expects a regular visitor to know.",
  },
  {
    text: "The mailman rings the bell, I do my job, he runs away. If that is not a five-star review of my security work, I do not know what is.",
    angle: "triumph",
    joke: "The turn is the performance review: the dog grades his own barking as security work, and the mailman fleeing is the proof it works.",
    dogVoice: "Barking reframed as a job with results, measured in fleeing mailmen.",
  },
  {
    text: "Suspicious man. The mailman carries a bag full of paper, no biscuits, and every dog on the street agrees he smells like secrets.",
    angle: "suspicion",
    joke: "The turn is the neighbourhood consensus: every dog agrees, and the bag full of paper with no biscuits is the evidence.",
    dogVoice: "Smell as evidence, biscuits as the standard, and the whole street as witnesses.",
  },
  {
    text: "The mailman has been coming for years and I have never once seen him eat a single thing he delivers. What is in those envelopes? I demand answers.",
    angle: "suspicion",
    joke: "The turn is the interrogation: if he never eats the deliveries, the envelopes must be hiding something, and the dog wants answers.",
    dogVoice: "Food is the only honest test of a delivery, and the dog applies it strictly.",
  },
  {
    text: "I offered the mailman a trade: one shoe for one biscuit. He declined. Rude, but I respect the hustle. Three stars.",
    angle: "bribe",
    joke: "The turn is the grudging respect: the bribe failed, but the dog admires a man who will not be bought for a shoe.",
    dogVoice: "A shoe is currency, a biscuit is the price, and haggling is how a dog does business.",
  },
  {
    text: "The mailman walks up my drive like he pays the mortgage. I bark, he flinches, we both pretend this is normal. One star for the act.",
    angle: "grievance",
    joke: "The turn is the shared pretence: both of them know the routine is absurd, and the dog docks a star for the performance.",
    dogVoice: "The drive is territory, the flinch is the score, and the act is the insult.",
  },
  {
    text: "Five stars. The mailman is the only visitor who never tries to pat my head, and for that alone I let him live another day.",
    angle: "triumph",
    joke: "The turn is the mercy: the highest rating in the pool, given only because he keeps his hands off the dog's head.",
    dogVoice: "A pat on the head is an insult, and sparing a life is the dog's highest praise.",
  },
  {
    text: "The mailman knocked, I barked, he left a parcel and ran. Honestly, the chase is the best part of my day. Four stars.",
    angle: "triumph",
    joke: "The turn is the confession: the dog admits the whole performance is for the chase, and rates the visit on the fun it gave him.",
    dogVoice: "The chase is the reward, and the parcel is just the excuse for it.",
  },
  {
    text: "I have filed 400 complaints about the mailman with my owner and nothing has changed. He still comes. I still bark. The system works.",
    angle: "grievance",
    joke: "The turn is the punchline that the system works: the complaints changed nothing, which suits the dog perfectly, because the barking is the point.",
    dogVoice: "Complaints filed with the owner, counted like a dog counts everything, in hundreds.",
  },
  {
    text: "Two stars. The mailman brings bills, not biscuits, and then acts surprised when I treat him like the villain he is.",
    angle: "grievance",
    joke: "The turn is the casting: bills make him the villain, and the dog's treatment of him is only typecasting.",
    dogVoice: "Bills are the enemy's calling card, biscuits the hero's, and the dog knows the difference.",
  },
  {
    text: "The mailman is punctual, polite, and completely unbribable, which is why I have spent three years trying to bite him anyway.",
    angle: "triumph",
    joke: "The turn is the dog's persistence: the man's virtues are exactly why the dog keeps trying, and 'anyway' is the whole joke.",
    dogVoice: "Punctuality means nothing to a dog; the only honest review of a regular is whether he can be bitten.",
  },
  {
    text: "I let the mailman deliver the mail and he still will not throw the ball. One star, and I am telling every dog on the street.",
    angle: "grievance",
    joke: "The turn is the threat: the dog allowed the delivery, got no ball thrown in return, and now the whole street will hear about it.",
    dogVoice: "Throwing the ball is the toll for entry, and gossip is how a dog leaves a review.",
  },
];

// ---------------------------------------------------------------------------
// Word lists for the scorer
//
// These are the deterministic features the scorer reads off each line.
// They are deliberately small and concrete: dog words a dog would use,
// visit words that tie the joke to the mailman's round, mailman details
// that could not belong to any other visitor, and human words that give
// away a person wearing a fur suit. Nothing here is a secret and nothing
// is read from the network; the lists are part of the program.
// ---------------------------------------------------------------------------

/** Words a dog would use: body, senses, food, play, territory. */
const DOG_VOICE_WORDS: readonly string[] = [
  "bark", "sniff", "smell", "tail", "paw", "treat", "biscuit", "belly",
  "woof", "chase", "good boy", "snout", "howl", "fetch", "ball", "gate",
  "letterbox", "snack", "shoe", "flinch", "run", "runs", "ran",
];

/** Words that tie the joke to the mailman's visit itself. */
const VISIT_WORDS: readonly string[] = [
  "knock", "door", "gate", "letterbox", "deliver", "drive", "parcel",
  "bag", "route", "every day", "bell", "visit", "street",
];

/** Details that belong to the mailman and no other visitor. */
const MAILMAN_DETAIL_WORDS: readonly string[] = [
  "uniform", "bag", "letter", "parcel", "bill", "envelope", "letterbox",
  "route", "knock", "every day", "post", "mail", "mailman", "postman",
  "bell",
];

/** Words that betray a human mind: bills, mortgages, systems, careers. */
const HUMAN_WORDS: readonly string[] = [
  "mortgage", "cardio", "system", "invoice", "subscription", "hustle",
  "security work",
];

/** Words that mark a turn or a twist near the end of the line. */
const TURN_WORDS: readonly string[] = [
  "still", "anyway", "yet", "never once", "another day", "either",
  "honestly", "if that", "for that alone", "and for that",
];

/** Words that show the dog's side of the visit: the grievance, bribe, suspicion or triumph. */
const ANGLE_WORDS: readonly string[] = [
  "one star", "two stars", "three stars", "four stars", "five stars",
  "rude", "cheek", "nerve", "villain", "complaint", "suspicious",
  "secrets", "demand", "trade", "offer", "share", "respect",
  "let him live", "my job", "security", "telling every dog",
];

/** Lived-in details: a count or a stretch of time only a regular would know. */
const LIVED_IN_MARKERS: readonly string[] = [
  "400", "200 times", "three years", "full year", "every day", "for years",
];

/** Count how many of the given words appear in the text (case-insensitive). */
function countHits(text: string, words: readonly string[]): number {
  const lower = text.toLowerCase();
  let hits = 0;
  for (const word of words) {
    if (lower.includes(word)) hits += 1;
  }
  return hits;
}

/** Count sentence-ending punctuation, i.e. how many sentences the line holds. */
function countSentences(text: string): number {
  const matches = text.match(/[.!?]+/g);
  return matches === null ? 1 : matches.length;
}

// ---------------------------------------------------------------------------
// Scorer: the judge's five criteria, in the judge's own order
//
// Each criterion scores 0..10. The weights are equal on purpose: the judge
// says to go through the criteria in order and let the first difference
// decide, so the tie-break below compares the criteria one by one, in
// order, before it ever looks at the total. The total is only the first
// sort key; the ordered criteria are the real decision.
// ---------------------------------------------------------------------------

/** 1. On brief: a funny one-line review a dog gives the mailman. */
function scoreOnBrief(candidate: Candidate): CriterionScore {
  const text = candidate.text;
  let points = 0;
  const reasons: string[] = [];
  if (/mailman|postman/i.test(text)) {
    points += 3;
    reasons.push("names the mailman");
  }
  if (/star/i.test(text)) {
    points += 3;
    reasons.push("reads as a review (stars)");
  }
  if (countHits(text, DOG_VOICE_WORDS) >= 1) {
    points += 2;
    reasons.push("a dog is clearly speaking");
  }
  if (!text.includes("\n")) {
    points += 2;
    reasons.push("one line");
  }
  return {
    name: "1. On brief",
    points,
    max: 10,
    reason: reasons.join("; ") || "off brief",
  };
}

/** 2. The dog's side of the visit is the joke: grievance, bribe, suspicion, triumph. */
function scoreDogSide(candidate: Candidate): CriterionScore {
  const text = candidate.text;
  let points = 0;
  const reasons: string[] = [];
  // Every candidate carries an explicit angle from the judge's own list.
  points += 4;
  reasons.push(`angle: ${candidate.angle}`);
  const angleHits = countHits(text, ANGLE_WORDS);
  points += Math.min(3, angleHits);
  reasons.push(`${angleHits} angle word(s) in the line`);
  if (countHits(text, VISIT_WORDS) >= 1) {
    points += 3;
    reasons.push("the visit itself is in the line");
  }
  return {
    name: "2. Dog's side of the visit",
    points: Math.min(10, points),
    max: 10,
    reason: reasons.join("; "),
  };
}

/** 3. The voice is a dog's, with a dog's priorities and vocabulary. */
function scoreDogVoice(candidate: Candidate): CriterionScore {
  const text = candidate.text;
  let points = 0;
  const reasons: string[] = [];
  const dogHits = countHits(text, DOG_VOICE_WORDS);
  points += Math.min(5, dogHits);
  reasons.push(`${dogHits} dog-vocabulary hit(s)`);
  if (/\b(I|my|me)\b/.test(text)) {
    points += 2;
    reasons.push("first-person dog");
  }
  const humanHits = countHits(text, HUMAN_WORDS);
  if (humanHits > 0) {
    points -= Math.min(3, humanHits);
    reasons.push(`${humanHits} human-word giveaway(s)`);
  }
  points = Math.max(0, Math.min(10, points));
  return {
    name: "3. Dog's voice",
    points,
    max: 10,
    reason: reasons.join("; "),
  };
}

/** 4. One line, tight and complete, with a turn at the end. */
function scoreTightness(candidate: Candidate): CriterionScore {
  const text = candidate.text;
  const len = [...text].length;
  let points = 0;
  const reasons: string[] = [];
  if (len <= 120) {
    points += 4;
    reasons.push(`${len} chars, tight`);
  } else if (len <= 150) {
    points += 3;
    reasons.push(`${len} chars`);
  } else if (len <= 180) {
    points += 2;
    reasons.push(`${len} chars, loose`);
  } else {
    points += 1;
    reasons.push(`${len} chars, near the cap`);
  }
  const tail = text.slice(-45).toLowerCase();
  if (countHits(tail, TURN_WORDS) >= 1) {
    points += 3;
    reasons.push("turn lands in the tail");
  } else if (countHits(text, TURN_WORDS) >= 1) {
    points += 1;
    reasons.push("turn lands mid-line");
  } else {
    reasons.push("no clear turn");
  }
  const sentences = countSentences(text);
  if (sentences <= 2) {
    points += 3;
    reasons.push(`${sentences} sentence(s), complete`);
  } else if (sentences === 3) {
    points += 2;
    reasons.push("3 sentences");
  } else {
    points += 1;
    reasons.push(`${sentences} sentences, baggy`);
  }
  return {
    name: "4. Tight, with a turn",
    points: Math.min(10, points),
    max: 10,
    reason: reasons.join("; "),
  };
}

/** 5. The laugh comes from this dog and this mailman, not a generic pun. */
function scoreSpecificity(candidate: Candidate): CriterionScore {
  const text = candidate.text;
  let points = 0;
  const reasons: string[] = [];
  const detailHits = countHits(text, MAILMAN_DETAIL_WORDS);
  points += Math.min(5, detailHits);
  reasons.push(`${detailHits} mailman detail(s)`);
  if (countHits(text, LIVED_IN_MARKERS) >= 1) {
    points += 2;
    reasons.push("lived-in detail (count or time)");
  }
  // "Visitor" is not generic here: in context it means the mailman as the
  // one regular caller, so only truly anonymous wording is penalised.
  if (/stranger|some guy|gentleman/i.test(text)) {
    points -= 3;
    reasons.push("generic-door wording");
  }
  if (
    countHits(text, DOG_VOICE_WORDS) >= 1 &&
    countHits(text, MAILMAN_DETAIL_WORDS) >= 1
  ) {
    points += 3;
    reasons.push("dog word + mailman detail in one line");
  }
  points = Math.max(0, Math.min(10, points));
  return {
    name: "5. This dog, this mailman",
    points,
    max: 10,
    reason: reasons.join("; "),
  };
}

/** Score one candidate against all five criteria, in the judge's order. */
function scoreCandidate(candidate: Candidate): ScoredCandidate {
  const criteria: CriterionScore[] = [
    scoreOnBrief(candidate),
    scoreDogSide(candidate),
    scoreDogVoice(candidate),
    scoreTightness(candidate),
    scoreSpecificity(candidate),
  ];
  const total = criteria.reduce((sum, c) => sum + c.points, 0);
  return { candidate, criteria, total };
}

/**
 * Pick the winner the way the judge decides: highest total first, then
 * the criteria in order (the first criterion where two lines differ
 * decides), then the shorter line, then the earliest in the pool so the
 * choice is fully deterministic.
 */
function pickWinner(scored: ScoredCandidate[]): ScoredCandidate {
  const sorted = [...scored].sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total;
    for (let i = 0; i < a.criteria.length; i += 1) {
      if (b.criteria[i].points !== a.criteria[i].points) {
        return b.criteria[i].points - a.criteria[i].points;
      }
    }
    const lenA = [...a.candidate.text].length;
    const lenB = [...b.candidate.text].length;
    if (lenA !== lenB) return lenA - lenB;
    return scored.indexOf(a) - scored.indexOf(b);
  });
  return sorted[0];
}

// ---------------------------------------------------------------------------
// Gate validation (sealed scorer rules, from the kit)
// ---------------------------------------------------------------------------

/** entry.txt must be UTF-8 text of 1-200 characters, not only whitespace. */
function validateGate(text: string): { valid: boolean; problems: string[] } {
  const problems: string[] = [];
  const len = [...text].length;
  if (len < GATE_MIN_CHARS) problems.push(`too short: ${len} chars`);
  if (len > GATE_MAX_CHARS) problems.push(`too long: ${len} chars`);
  if (text.trim().length === 0) problems.push("only whitespace");
  if (text.includes("\n") || text.includes("\r")) {
    problems.push("more than one line");
  }
  return { valid: problems.length === 0, problems };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main(): void {
  const scored = CANDIDATES.map(scoreCandidate);

  // Show the whole board so the choice is auditable, best first.
  const board = [...scored].sort((a, b) => b.total - a.total);
  for (const entry of board) {
    const breakdown = entry.criteria
      .map((c) => `${c.points}/${c.max}`)
      .join(" ");
    console.log(
      `${String(entry.total).padStart(2, " ")} [${breakdown}] ` +
        `(${[...entry.candidate.text].length} chars) ${entry.candidate.text}`,
    );
  }

  const winner = pickWinner(scored);
  const text = winner.candidate.text;
  console.log("");
  console.log(`Winner (${[...text].length} chars): ${text}`);
  for (const c of winner.criteria) {
    console.log(`  ${c.name}: ${c.points}/${c.max} — ${c.reason}`);
  }

  const gate = validateGate(text);
  if (!gate.valid) {
    throw new Error(`Winner fails the gate: ${gate.problems.join("; ")}`);
  }

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.txt");
  writeFileSync(outPath, text, "utf8");

  // Read it back and verify the bytes match exactly.
  const readBack = readFileSync(outPath, "utf8");
  if (readBack !== text) {
    throw new Error("Read-back mismatch: entry.txt does not match the winner");
  }
  const gateAgain = validateGate(readBack);
  if (!gateAgain.valid) {
    throw new Error(
      `Written file fails the gate: ${gateAgain.problems.join("; ")}`,
    );
  }
  console.log(`Wrote ${outPath} (${[...readBack].length} chars, gate OK)`);
}

main();
