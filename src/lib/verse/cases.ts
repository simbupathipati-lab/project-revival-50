import { intBetween, mulberry32, pick, shuffle, type Rng } from "./rng";
import type { PortraitKey, SceneKey } from "./detective-art";

export type EvidenceKind = "photo" | "document" | "cctv" | "interview";
export type Evidence = {
  id: string; name: string; location: number; kind: EvidenceKind; clue: string;
  /** Minutes after midnight, when the evidence fixes a moment on the timeline. */
  time?: number;
  /** Hidden evidence only appears after a close look at the item named here. */
  hidden?: boolean; revealedBy?: string;
  implicates?: number; clears?: number; contradicts?: number;
  /** Looks bad for an innocent suspect until the resolving evidence is found. */
  misleading?: { suspect: number; resolvedBy: string };
  witness?: number;
};
export type Suspect = { name: string; role: string; portrait: PortraitKey; statement: string; followUp?: string };
export type Case = {
  title: string; intro: string; locations: { name: string; scene: SceneKey }[]; suspects: Suspect[]; evidence: Evidence[];
  culprit: number; explanations: string[]; reason: number; crimeTime?: number; generated: boolean;
};

export const clock = (m: number) => `${String(Math.floor((((m % 1440) + 1440) % 1440) / 60)).padStart(2, "0")}:${String((((m % 1440) + 1440) % 1440) % 60).padStart(2, "0")}`;

/** Suspects that the evidence, taken together, genuinely points at (misleading clues excluded). */
export function implicated(c: Case): number[] {
  const counts = new Map<number, number>();
  for (const e of c.evidence) if (e.implicates !== undefined && !e.misleading) counts.set(e.implicates, (counts.get(e.implicates) ?? 0) + 1);
  return [...counts.keys()];
}

/** Lists every reason a case would be unfair or unsolvable; an empty list means it is sound. */
export function caseProblems(c: Case): string[] {
  const problems: string[] = [], ids = new Set(c.evidence.map((e) => e.id));
  if (ids.size !== c.evidence.length) problems.push("duplicate evidence ids");
  if (!c.suspects[c.culprit]) problems.push("culprit is not a suspect");
  if (!c.explanations[c.reason]) problems.push("missing correct explanation");
  if (c.suspects.length < 3) problems.push("needs at least three suspects");
  if (c.evidence.filter((e) => !e.hidden).length < 3) problems.push("needs three visible clues");
  const pointed = implicated(c);
  if (pointed.length !== 1 || pointed[0] !== c.culprit) problems.push("evidence must point at the culprit alone");
  if (c.evidence.filter((e) => e.implicates === c.culprit && !e.hidden && !e.misleading).length < 2) problems.push("needs two visible clues against the culprit");
  if (!c.evidence.some((e) => e.contradicts === c.culprit)) problems.push("culprit's statement is never contradicted");
  for (const e of c.evidence) {
    if (e.location < 0 || e.location >= c.locations.length) problems.push(`${e.id}: unknown location`);
    if (e.hidden && (!e.revealedBy || !ids.has(e.revealedBy))) problems.push(`${e.id}: hidden clue cannot be found`);
    if (e.clears === c.culprit) problems.push(`${e.id}: clears the culprit`);
    if (e.contradicts !== undefined && e.contradicts !== c.culprit) problems.push(`${e.id}: contradicts an honest statement`);
    if (e.misleading) {
      const fix = c.evidence.find((r) => r.id === e.misleading?.resolvedBy);
      if (!fix || fix.hidden || fix.clears !== e.misleading.suspect || e.misleading.suspect === c.culprit) problems.push(`${e.id}: misleading clue is never resolved`);
    }
  }
  if (c.generated) {
    c.suspects.forEach((_, i) => { if (i !== c.culprit && !c.evidence.some((e) => e.clears === i && !e.hidden)) problems.push(`suspect ${i} is never cleared`); });
    const before = c.evidence.filter((e) => e.implicates === c.culprit && e.time !== undefined && c.crimeTime !== undefined && Math.abs(e.time - c.crimeTime) > 30);
    if (before.length) problems.push("timeline places the culprit away from the crime");
  }
  return problems;
}

type Tag = { hidden?: boolean; neutral?: boolean; clears?: number; contradicts?: boolean; witness?: number; time?: number };
type LegacyItem = [name: string, kind: EvidenceKind, clue: string, tag?: Tag];
function legacy(title: string, intro: string, places: [string, SceneKey][], items: LegacyItem[][], people: [string, string, PortraitKey, string][], culprit: number, explanations: string[], reason: number, followUp: string): Case {
  const evidence: Evidence[] = [];
  items.forEach((list, location) => list.forEach(([name, kind, clue, tag = {}], i) => {
    const first = `l${location}e0`;
    evidence.push({
      id: `l${location}e${i}`, name, location, kind, clue,
      ...(tag.time !== undefined ? { time: tag.time } : {}),
      ...(tag.hidden ? { hidden: true, revealedBy: first } : {}),
      ...(tag.clears !== undefined ? { clears: tag.clears } : tag.neutral ? {} : { implicates: culprit }),
      ...(tag.contradicts ? { contradicts: culprit } : {}),
      ...(tag.witness !== undefined ? { witness: tag.witness } : {}),
    });
  }));
  return { title, intro, locations: places.map(([name, scene]) => ({ name, scene })), suspects: people.map(([name, role, portrait, statement], i) => ({ name, role, portrait, statement, ...(i === culprit ? { followUp } : {}) })), evidence, culprit, explanations, reason, generated: false };
}

/** The seven original case files, now with photographs, footage and interviews attached. */
export const classicCases: Case[] = [
  legacy("The Missing Diamond", "At 9:10 PM the museum’s Orion Diamond vanished from a locked exhibition room. Only three staff members remained in the building.",
    [["Exhibition room", "museum"], ["Staff corridor", "corridor"]],
    [[["Display case", "photo", "A fresh print on the inside latch matches the museum assistant, Mira."], ["Camera console", "document", "The camera was disabled at 9:02 using Mira’s personal access card.", { contradicts: true, time: 1262 }], ["Floor vent", "photo", "A blue thread is caught in the vent. Mira wore a blue jacket.", { hidden: true }]],
     [["Patrol log", "document", "The guard’s patrol gap was 8:40–8:50, twenty minutes before the theft. From 9:00 he is on the entrance camera.", { clears: 0, time: 1250 }], ["Cleaner’s cart", "interview", "The cleaner heard a latch click at 9:05, then saw Mira leaving the exhibition.", { witness: 2, time: 1265 }], ["Storage locker", "photo", "Mira’s locker contains an empty diamond shipping pouch."]]],
    [["Jon", "Security guard", "guard", "“I took an early break, then watched the front entrance from 9:00.”"], ["Mira", "Museum assistant", "assistant", "“I never entered the exhibition after closing. My card stayed with me.”"], ["Leah", "Cleaner", "cleaner", "“I was in the corridor. I heard the display latch and saw a blue jacket.”"]],
    1, ["The guard left his patrol before the theft.", "Mira disabled the camera with her card and used the display latch.", "The cleaner’s cart could carry a diamond."], 1, "“…If my card was used, then yes — it never left my pocket. I only wanted to hold it once.”"),
  legacy("The Disappearing Scientist", "Dr. Vale disappeared from a research lab. A forged evacuation message lured her into a locked test chamber.",
    [["Laboratory", "lab"], ["Test chamber controls", "security"]],
    [[["Terminal", "document", "The evacuation message was sent from technician Ren’s logged-in terminal."], ["Lab door", "document", "The door log shows Vale followed Ren’s card into chamber B — while Ren claims he was fixing a sensor elsewhere.", { contradicts: true }], ["Desk drawer", "document", "Ren’s notebook says “delay the test until my patent is filed.”", { hidden: true }]],
     [["Control panel", "photo", "The chamber was locked remotely with Ren’s maintenance code."], ["Security camera", "cctv", "Professor Ivo was in a live conference during the incident.", { clears: 1 }], ["Intercom", "interview", "Vale says Ren told her there was a dangerous gas leak. There was no leak."]]],
    [["Ren", "Technician", "technician", "“I was fixing a sensor. Anyone could use my terminal.”"], ["Ivo", "Professor", "professor", "“My conference recording confirms where I was.”"], ["Nia", "Courier", "courier", "“I delivered a package at the gate and never went inside.”"], ["Sol", "Intern", "assistant", "“I heard the evacuation announcement but my card cannot open chamber B.”"]],
    0, ["Ren forged the alert and locked Vale away to delay her test.", "Ivo abandoned the conference to hide Vale.", "The courier stole a laboratory key."], 0, "“The door log… I only needed a few more days for the patent. She was never in danger.”"),
  legacy("The Secret Room", "An antique archive was opened overnight. The building’s hidden room contains the missing ledger.",
    [["Archive", "archive"], ["Hidden room passage", "corridor"]],
    [[["Cabinet lock", "photo", "No forced entry. Only archivist Tess holds the duplicate brass key."], ["Visitor ledger", "document", "Tess signed out at 7 PM but her key card re-entered at 11 PM.", { contradicts: true, time: 1380 }], ["Bookcase", "photo", "Fresh graphite marks match Tess’s restoration pencil.", { hidden: true }]],
     [["Old chest", "photo", "The missing ledger lies beneath a restoration cloth labeled TESS."], ["Wall clock", "photo", "The clock stopped at 11:12, when Tess’s entry was logged.", { time: 1392 }], ["Window", "photo", "The window was sealed from inside; nobody entered through it.", { neutral: true }]]],
    [["Tess", "Archivist", "archivist", "“I went home at seven and stayed there.”"], ["Ben", "Caretaker", "caretaker", "“I checked the building exterior at midnight.”"], ["Omar", "Collector", "promoter", "“I visited in the afternoon, escorted at all times.”"], ["Ada", "Historian", "professor", "“I only received digital scans.”"], ["Pia", "Photographer", "courier", "“I left before six.”"]],
    0, ["The sealed window proves an outside intruder.", "Tess returned with her key and concealed the ledger in her restoration cloth.", "Ben stole the ledger during the exterior check."], 1, "“Eleven o’clock? …The ledger was going to be sold. I was protecting it.”"),
  legacy("The Stolen Prototype", "A robot prototype vanished during a power outage. The shipping manifest contains one unauthorized departure.",
    [["Workshop", "workshop"], ["Loading bay", "loading"]],
    [[["Power panel", "photo", "Technician Kai cut power using a service key registered to him."], ["Workbench", "photo", "Kai’s grease-stained gloves left prints on the prototype handle."], ["Toolbox", "photo", "A prototype serial label is hidden under Kai’s wrench.", { hidden: true }]],
     [["Manifest", "document", "Kai added a shipment of “scrap” weighing exactly as much as the prototype.", { contradicts: true }], ["Gate camera", "cctv", "Driver Bo was loading a different truck under supervision.", { clears: 1 }], ["Crate", "photo", "The prototype is inside a crate signed by Kai."]]],
    [["Kai", "Technician", "technician", "“I only shipped scrap after the outage.”"], ["Bo", "Driver", "driver", "“The gate camera shows every crate I loaded.”"], ["Eli", "Engineer", "professor", "“My workstation battery stayed on.”"], ["Mae", "Designer", "assistant", "“I was presenting remotely.”"], ["Al", "Inspector", "inspector", "“I arrived after power returned.”"]],
    0, ["Kai hid the prototype in a falsely labeled scrap shipment.", "The driver took the robot because he had a truck.", "The engineer erased all blueprints."], 0, "“Scrap doesn’t weigh that much, does it. A buyer was waiting at the port.”"),
  legacy("The Midnight Message", "A forged midnight message canceled a concert and redirected ticket money. Trace the sender.",
    [["Office", "theatre"], ["Security desk", "security"]],
    [[["Mail terminal", "document", "The forged message was sent from promoter Lio’s machine."], ["Receipt folder", "document", "Redirected refunds lead to Lio’s private account.", { contradicts: true }], ["Waste basket", "document", "A draft cancellation signed by Lio is torn in the basket.", { hidden: true }]],
     [["Stage microphone", "interview", "Singer Ria was rehearsing live while the message was sent.", { clears: 0, witness: 0 }], ["Lighting log", "document", "Technician Dev’s console has no email access.", { clears: 2 }], ["Night register", "document", "Only Lio stayed in the office after midnight."]]],
    [["Ria", "Singer", "singer", "“There is a full rehearsal recording.”"], ["Lio", "Promoter", "promoter", "“It must have been a technical error.”"], ["Dev", "Technician", "technician", "“My console controls lights only.”"], ["Meg", "Usher", "cleaner", "“I went home at ten.”"], ["Noa", "Designer", "assistant", "“I worked from home.”"]],
    1, ["Ria canceled her rehearsal.", "Lio forged the cancellation to redirect refunds to his account.", "The usher sent the message from the stage."], 1, "“A technical error doesn’t pick a bank account. The hall was losing money — I took what I was owed.”"),
  legacy("The Missing Museum Painting", "The gallery’s moonlit landscape disappeared during a restoration evening. A replacement canvas hides a deliberate switch.",
    [["Gallery", "gallery"], ["Restoration studio", "workshop"]],
    [[["Empty frame", "photo", "The frame was opened with curator Una’s numbered conservation key."], ["Camera record", "cctv", "Una entered carrying two canvas cases and left carrying one.", { contradicts: true }], ["Paint fleck", "photo", "A fresh gold fleck matches Una’s restoration apron.", { hidden: true }]],
     [["Work order", "document", "No removal was authorized. Una wrote a false transport order."], ["Canvas case", "photo", "The original painting is inside a case labeled with Una’s initials."], ["Visitor log", "document", "The other staff were attending a recorded training session.", { clears: 1 }]]],
    [["Una", "Curator", "archivist", "“I moved only an empty frame.”"], ["Vic", "Guide", "courier", "“The training video shows me throughout the evening.”"], ["Wen", "Artist", "singer", "“I delivered fresh paint before the gallery closed.”"], ["Zed", "Guard", "guard", "“I stayed at the entrance for the training.”"], ["Bea", "Registrar", "inspector", "“No transport was approved.”"]],
    0, ["The artist took the painting with the paint delivery.", "Una forged a work order and concealed the original in her labeled case.", "The guard opened an unlocked window."], 1, "“Two cases in, one out. I couldn’t watch it be sold to a private vault.”"),
  legacy("The Abandoned Laboratory", "An old laboratory’s sealed research vault was opened. Someone used a forged inspection to remove its last data drive.",
    [["Research vault", "vault"], ["Inspection bay", "loading"]],
    [[["Access terminal", "document", "The vault opened with inspector Dara’s active biometric record."], ["Dust trail", "photo", "The trail leads to Dara’s inspection vehicle, not the public exit."], ["Hidden receipt", "document", "Dara signed a private offer to sell the archived research.", { hidden: true }]],
     [["Permit", "document", "The inspection permit was fabricated on Dara’s issued laptop."], ["Vehicle compartment", "photo", "The missing drive is stored beneath Dara’s inspection tools."], ["Arrival camera", "cctv", "Every other visitor arrived after the vault had already opened — and Dara was already inside.", { contradicts: true }]]],
    [["Cai", "Historian", "professor", "“I arrived at noon.”"], ["Dara", "Inspector", "inspector", "“The vault was empty when I arrived.”"], ["Fay", "Engineer", "technician", "“My old access was revoked years ago.”"], ["Gus", "Archivist", "archivist", "“I catalog only public records.”"], ["Hal", "Driver", "driver", "“I waited outside the gate.”"]],
    1, ["The historian opened the vault before arriving.", "Dara forged an inspection to steal and sell the data drive.", "The engineer used a revoked card."], 1, "“Empty when I arrived… because I emptied it. The research was rotting here.”"),
];

type Role = { role: string; portrait: PortraitKey };
type Setting = { place: string; scenes: [SceneKey, SceneKey]; rooms: [string, string]; lock: string; exit: string; roles: Role[] };
const SETTINGS: Setting[] = [
  { place: "the Halden Museum", scenes: ["museum", "security"], rooms: ["Exhibition hall", "Security room"], lock: "display cabinet", exit: "the service stairs", roles: [{ role: "Night guard", portrait: "guard" }, { role: "Curator’s assistant", portrait: "assistant" }, { role: "Cleaner", portrait: "cleaner" }, { role: "Insurance assessor", portrait: "inspector" }, { role: "Courier", portrait: "courier" }, { role: "Visiting scholar", portrait: "professor" }] },
  { place: "Brightwell Research Labs", scenes: ["lab", "corridor"], rooms: ["Laboratory", "Service corridor"], lock: "sample vault", exit: "the fire door", roles: [{ role: "Technician", portrait: "technician" }, { role: "Professor", portrait: "professor" }, { role: "Courier", portrait: "courier" }, { role: "Cleaner", portrait: "cleaner" }, { role: "Safety inspector", portrait: "inspector" }, { role: "Guard", portrait: "guard" }] },
  { place: "the Marlow Archive", scenes: ["archive", "corridor"], rooms: ["Reading room", "Back corridor"], lock: "map cabinet", exit: "the basement door", roles: [{ role: "Archivist", portrait: "archivist" }, { role: "Caretaker", portrait: "caretaker" }, { role: "Historian", portrait: "professor" }, { role: "Research assistant", portrait: "assistant" }, { role: "Courier", portrait: "courier" }] },
  { place: "Pier 9 warehouse", scenes: ["harbour", "loading"], rooms: ["Warehouse floor", "Loading bay"], lock: "bonded cage", exit: "the roller door", roles: [{ role: "Truck driver", portrait: "driver" }, { role: "Night guard", portrait: "guard" }, { role: "Customs inspector", portrait: "inspector" }, { role: "Courier", portrait: "courier" }, { role: "Dock foreman", portrait: "caretaker" }, { role: "Crane technician", portrait: "technician" }] },
  { place: "the Grand Aurelia Hotel", scenes: ["hotel", "corridor"], rooms: ["Suite 41", "Service corridor"], lock: "wall safe", exit: "the service lift", roles: [{ role: "Housekeeper", portrait: "cleaner" }, { role: "Businessman", portrait: "promoter" }, { role: "Lounge singer", portrait: "singer" }, { role: "Night porter", portrait: "guard" }, { role: "Courier", portrait: "courier" }, { role: "Concierge", portrait: "caretaker" }] },
  { place: "Skarholm Observatory", scenes: ["observatory", "security"], rooms: ["Telescope dome", "Control room"], lock: "instrument case", exit: "the spiral stairs", roles: [{ role: "Astronomer", portrait: "professor" }, { role: "Technician", portrait: "technician" }, { role: "Graduate student", portrait: "assistant" }, { role: "Caretaker", portrait: "caretaker" }, { role: "Grant auditor", portrait: "inspector" }] },
  { place: "the Lyric Concert Hall", scenes: ["theatre", "loading"], rooms: ["Backstage office", "Stage door yard"], lock: "cash box", exit: "the stage door", roles: [{ role: "Promoter", portrait: "promoter" }, { role: "Singer", portrait: "singer" }, { role: "Sound technician", portrait: "technician" }, { role: "Usher", portrait: "cleaner" }, { role: "Driver", portrait: "driver" }] },
  { place: "the Verity Gallery", scenes: ["gallery", "workshop"], rooms: ["Main gallery", "Framing workshop"], lock: "climate case", exit: "the workshop door", roles: [{ role: "Registrar", portrait: "archivist" }, { role: "Gallery guard", portrait: "guard" }, { role: "Art critic", portrait: "professor" }, { role: "Framer", portrait: "caretaker" }, { role: "Intern", portrait: "assistant" }, { role: "Art handler", portrait: "driver" }] },
];
const CRIMES = [
  { title: "The Vanished", object: ["Star Sapphire", "Meridian Chronometer", "Founders’ Charter", "Silver Astrolabe", "Kestrel Manuscript"], verb: "was taken from", method: "opened", motive: "a private buyer’s offer", container: "a padded case" },
  { title: "The Switched", object: ["Auction Ledger", "Blueprint Roll", "Signed Contract", "Shipping Manifest", "Research Notebook"], verb: "was swapped for a forgery inside", method: "opened", motive: "a debt that was due this week", container: "a document tube" },
  { title: "The Silenced", object: ["Alarm Controller", "Backup Drive", "Signal Recorder", "Vault Timer"], verb: "was pulled out of", method: "unlocked", motive: "an inspection they could not afford to fail", container: "a tool bag" },
];
const NAMES = ["Anya", "Bram", "Cleo", "Dov", "Esme", "Finn", "Greta", "Hugo", "Ines", "Jude", "Kira", "Lars", "Mina", "Nils", "Odile", "Pavel", "Quin", "Rosa", "Stellan", "Tova", "Ulric", "Vera", "Wim", "Yara", "Zeno"];
const TRAITS = ["a green raincoat", "a red scarf", "a yellow hard hat", "a grey wool cap", "a white lab coat", "a striped umbrella", "a brown satchel"];
const BELONGINGS = ["glove", "reading glasses", "staff lanyard", "pocket torch", "fountain pen"];
const ALIBIS = ["on a recorded video call", "signing the delivery book at the front gate", "on camera in the staff canteen", "at the pharmacy across the street, receipt in hand", "locked out and waiting with the night bus driver"];

/**
 * Builds a mystery from a reusable structure: one culprit with access, a trace and a broken
 * alibi; every other suspect cleared by evidence; one misleading clue with its explanation.
 * complexity 1–3 sets the number of suspects and false leads.
 */
export function generateCase(seed: number, complexity = 1): Case {
  const rng: Rng = mulberry32(seed);
  const level = Math.max(1, Math.min(3, Math.round(complexity)));
  const setting = pick(rng, SETTINGS), crime = pick(rng, CRIMES), object = `the ${pick(rng, crime.object)}`;
  const count = Math.min(setting.roles.length, 2 + level + (level === 3 ? 0 : 1));
  const roles = shuffle(rng, setting.roles).slice(0, count), names = shuffle(rng, NAMES).slice(0, count);
  const culprit = intBetween(rng, 0, count - 1), T = 20 * 60 + intBetween(rng, 0, 23) * 10;
  const innocents = roles.map((_, i) => i).filter((i) => i !== culprit);
  const who = (i: number) => `${names[i] ?? "?"}`;
  const trait = pick(rng, TRAITS), belonging = pick(rng, BELONGINGS), alibis = shuffle(rng, ALIBIS);
  const framed = innocents[0] as number, witness = innocents[1] as number;
  const C = who(culprit), cRole = (roles[culprit]?.role ?? "").toLowerCase();

  const evidence: Evidence[] = [
    { id: "access", name: "Access log", location: 1, kind: "document", time: T - 8, implicates: culprit, clue: `The ${setting.lock} was ${crime.method} at ${clock(T - 8)} with the pass issued to ${C}, the ${cRole}.` },
    { id: "footage", name: "Camera footage", location: 1, kind: "cctv", time: T + 3, implicates: culprit, contradicts: culprit, clue: `At ${clock(T + 3)} a figure with ${trait} leaves by ${setting.exit} carrying ${crime.container}. ${C} wore ${trait} that evening.` },
    { id: "scene", name: `Empty ${setting.lock}`, location: 0, kind: "photo", time: T, clue: `No force was used on the ${setting.lock}: whoever did this had a working pass. The dust ring shows ${object} was lifted out around ${clock(T)}.` },
    { id: "found", name: `Dropped ${belonging}`, location: 0, kind: "photo", misleading: { suspect: framed, resolvedBy: "lost" }, implicates: framed, clue: `A ${belonging} marked with ${who(framed)}’s initials lies beside the ${setting.lock}.` },
    { id: "lost", name: "Lost-property book", location: 1, kind: "document", time: T - 190, clears: framed, clue: `${who(framed)} reported that ${belonging} missing at ${clock(T - 190)} — and was ${alibis[0]} from ${clock(T - 25)} to ${clock(T + 20)}.` },
    { id: "witness", name: `${who(witness)}’s account`, location: 0, kind: "interview", witness, time: T + 2, implicates: culprit, clue: `“I was ${alibis[1]} — check it. On my way back at ${clock(T + 2)} someone with ${trait} hurried past me toward ${setting.exit}.”` },
    { id: "receipt", name: "Time-stamped record", location: 1, kind: "document", time: T - 4, clears: witness, clue: `A time-stamped record confirms ${who(witness)} was ${alibis[1]} at ${clock(T - 4)}, a six-minute walk from the ${setting.rooms[0].toLowerCase()}.` },
    { id: "fibre", name: "Snagged fibre", location: 0, kind: "photo", hidden: true, revealedBy: "scene", implicates: culprit, clue: `Caught in the hinge: a thread that matches ${trait}. Only ${C} wore it.` },
    { id: "motive", name: "Folded note", location: 1, kind: "document", hidden: true, revealedBy: "access", implicates: culprit, clue: `Tucked behind the log: a note to ${C} about ${crime.motive}, dated yesterday.` },
  ];
  innocents.slice(2).forEach((i, k) => evidence.push({ id: `alibi${k}`, name: `${who(i)}’s whereabouts`, location: k % 2, kind: k % 2 ? "cctv" : "document", time: T - 2 + k, clears: i, clue: `${who(i)} was ${alibis[2 + k] ?? "seen in the lobby by two colleagues"} between ${clock(T - 30)} and ${clock(T + 15)}.` }));
  if (level >= 3) {
    const second = innocents[2] ?? witness;
    evidence.push({ id: "grudge", name: "Angry memo", location: 0, kind: "document", misleading: { suspect: second, resolvedBy: second === witness ? "receipt" : "alibi0" }, implicates: second, clue: `A memo from ${who(second)} complains bitterly about how ${object} was being handled.` });
  }

  const suspects: Suspect[] = roles.map((r, i) => ({
    name: who(i), role: r.role, portrait: r.portrait,
    statement: i === culprit ? `“I left ${setting.place} at ${clock(T - 40)} and did not come back. Ask anyone.”`
      : i === framed ? `“That ${belonging} went missing hours ago — I reported it. I was ${alibis[0]}.”`
      : i === witness ? `“I was ${alibis[1]}. I did pass someone in a hurry on my way back.”`
      : `“I was ${alibis[2 + innocents.indexOf(i) - 2] ?? "in the lobby with two colleagues"} the whole time.”`,
    ...(i === culprit ? { followUp: `“…The camera. All right, I came back. But ${crime.motive} left me no choice.”` } : {}),
  }));
  const truth = `${C} came back with a working pass, ${crime.method} the ${setting.lock} at ${clock(T - 8)} and left by ${setting.exit} — the log and the footage break the alibi.`;
  const wrong = [`${who(framed)} dropped the ${belonging} while taking ${object}.`, `${who(witness)} invented the hurrying figure to cover their own tracks.`];
  const explanations = shuffle(rng, [truth, ...wrong]);
  return {
    title: `${crime.title} ${object.replace("the ", "")}`,
    intro: `At ${clock(T)}, ${object} ${crime.verb} the ${setting.lock} at ${setting.place}. Nothing was forced, and ${count} people had reason to be nearby.`,
    locations: [{ name: setting.rooms[0], scene: setting.scenes[0] }, { name: setting.rooms[1], scene: setting.scenes[1] }],
    suspects, evidence, culprit, explanations, reason: explanations.indexOf(truth), crimeTime: T, generated: true,
  };
}

/** The seven case files of one session: classic cases alternate with freshly generated ones. */
export function sessionCase(stage: number, start: number, seed: number): Case {
  if (stage % 2 === 0) return classicCases[(start + stage / 2) % classicCases.length] as Case;
  return generateCase(seed + stage * 977, 1 + Math.floor((start + stage) / 2.5));
}
