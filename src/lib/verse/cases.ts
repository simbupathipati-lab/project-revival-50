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
  if (c.explanations.length < 4) problems.push("needs at least four explanations");
  if (new Set(c.explanations).size !== c.explanations.length) problems.push("duplicate explanations");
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

/** The seven original case files, updated with Indian suspect names, photographs, footage, interviews and decoy explanations. */
export const classicCases: Case[] = [
  legacy("The Missing Diamond", "At 9:10 PM the museum’s Orion Diamond vanished from a locked exhibition room. Only three staff members remained in the building.",
    [["Exhibition room", "museum"], ["Staff corridor", "corridor"]],
    [[["Display case", "photo", "A fresh print on the inside latch matches the museum assistant, Ananya."], ["Camera console", "document", "The camera was disabled at 9:02 using Ananya’s personal access card.", { contradicts: true, time: 1262 }], ["Floor vent", "photo", "A blue thread is caught in the vent. Ananya wore a blue jacket.", { hidden: true }]],
     [["Patrol log", "document", "The guard’s patrol gap was 8:40–8:50, twenty minutes before the theft. From 9:00 he is on the entrance camera.", { clears: 0, time: 1250 }], ["Cleaner’s cart", "interview", "The cleaner heard a latch click at 9:05, then saw Ananya leaving the exhibition.", { witness: 2, time: 1265 }], ["Storage locker", "photo", "Ananya’s locker contains an empty diamond shipping pouch."]]],
    [["Rohan", "Security guard", "guard", "“I took an early break, then watched the front entrance from 9:00.”"], ["Ananya", "Museum assistant", "assistant", "“I never entered the exhibition after closing. My card stayed with me.”"], ["Priya", "Cleaner", "cleaner", "“I was in the corridor. I heard the display latch and saw a blue jacket.”"]],
    1, [
      "Rohan left his patrol at 8:40 to take the diamond before the entrance camera started at 9:00.",
      "Priya smuggled the diamond out in her cleaner’s cart after hearing the latch click at 9:05.",
      "Ananya disabled the camera with her personal access card at 9:02 and used the display latch.",
      "Ananya accidentally bumped the display case earlier and reported the diamond missing later.",
      "A forced break-in bypassed the display latch, and Ananya’s card was cloned from her locker.",
    ], 2, "“…If my card was used, then yes — it never left my pocket. I only wanted to hold it once.”"),
  legacy("The Disappearing Scientist", "Dr. Kavya disappeared from a research lab. A forged evacuation message lured her into a locked test chamber.",
    [["Laboratory", "lab"], ["Test chamber controls", "security"]],
    [[["Terminal", "document", "The evacuation message was sent from technician Vikram’s logged-in terminal."], ["Lab door", "document", "The door log shows Dr. Kavya followed Vikram’s card into chamber B — while Vikram claims he was fixing a sensor elsewhere.", { contradicts: true }], ["Desk drawer", "document", "Vikram’s notebook says “delay the test until my patent is filed.”", { hidden: true }]],
     [["Control panel", "photo", "The chamber was locked remotely with Vikram’s maintenance code."], ["Security camera", "cctv", "Professor Raghav was in a live conference during the incident.", { clears: 1 }], ["Intercom", "interview", "Dr. Kavya says Vikram told her there was a dangerous gas leak. There was no leak."]]],
    [["Vikram", "Technician", "technician", "“I was fixing a sensor. Anyone could use my terminal.”"], ["Raghav", "Professor", "professor", "“My conference recording confirms where I was.”"], ["Divya", "Courier", "courier", "“I delivered a package at the gate and never went inside.”"], ["Nikhil", "Intern", "assistant", "“I heard the evacuation announcement but my card cannot open chamber B.”"]],
    0, [
      "Raghav abandoned his live conference to lure Dr. Kavya into chamber B.",
      "Vikram forged the gas-leak alert and locked Dr. Kavya in chamber B to delay her test.",
      "Divya stole a laboratory key at the gate and triggered the evacuation alert remotely.",
      "Vikram triggered the chamber lock by accident while repairing a faulty sensor nearby.",
      "Nikhil used Vikram’s unlocked terminal to lock Dr. Kavya inside after the announcement.",
    ], 1, "“The door log… I only needed a few more days for the patent. She was never in danger.”"),
  legacy("The Secret Room", "An antique archive was opened overnight. The building’s hidden room contains the missing ledger.",
    [["Archive", "archive"], ["Hidden room passage", "corridor"]],
    [[["Cabinet lock", "photo", "No forced entry. Only archivist Meera holds the duplicate brass key."], ["Visitor ledger", "document", "Meera signed out at 7 PM but her key card re-entered at 11 PM.", { contradicts: true, time: 1380 }], ["Bookcase", "photo", "Fresh graphite marks match Meera’s restoration pencil.", { hidden: true }]],
     [["Old chest", "photo", "The missing ledger lies beneath a restoration cloth labeled MEERA."], ["Wall clock", "photo", "The clock stopped at 11:12, when Meera’s entry was logged.", { time: 1392 }], ["Window", "photo", "The window was sealed from inside; nobody entered through it.", { neutral: true }]]],
    [["Meera", "Archivist", "archivist", "“I went home at seven and stayed there.”"], ["Arjun", "Caretaker", "caretaker", "“I checked the building exterior at midnight.”"], ["Kabir", "Collector", "promoter", "“I visited in the afternoon, escorted at all times.”"], ["Nandini", "Historian", "professor", "“I only received digital scans.”"], ["Tanvi", "Photographer", "courier", "“I left before six.”"]],
    0, [
      "The sealed window proves an outside intruder forced open the archive cabinet.",
      "Arjun removed the ledger during his midnight exterior check and blamed Meera’s cloth.",
      "Meera returned at 11 PM only to inspect the stopped clock, leaving the ledger untouched.",
      "Meera returned at 11 PM with her duplicate key and hid the ledger beneath her restoration cloth.",
      "Kabir quietly took the ledger during his afternoon visit before Meera signed out at 7 PM.",
    ], 3, "“Eleven o’clock? …The ledger was going to be sold. I was protecting it.”"),
  legacy("The Stolen Prototype", "A robot prototype vanished during a power outage. The shipping manifest contains one unauthorized departure.",
    [["Workshop", "workshop"], ["Loading bay", "loading"]],
    [[["Power panel", "photo", "Technician Siddharth cut power using a service key registered to him."], ["Workbench", "photo", "Siddharth’s grease-stained gloves left prints on the prototype handle."], ["Toolbox", "photo", "A prototype serial label is hidden under Siddharth’s wrench.", { hidden: true }]],
     [["Manifest", "document", "Siddharth added a shipment of “scrap” weighing exactly as much as the prototype.", { contradicts: true }], ["Gate camera", "cctv", "Driver Deepak was loading a different truck under supervision.", { clears: 1 }], ["Crate", "photo", "The prototype is inside a crate signed by Siddharth."]]],
    [["Siddharth", "Technician", "technician", "“I only shipped scrap after the outage.”"], ["Deepak", "Driver", "driver", "“The gate camera shows every crate I loaded.”"], ["Pranav", "Engineer", "professor", "“My workstation battery stayed on.”"], ["Sneha", "Designer", "assistant", "“I was presenting remotely.”"], ["Rajesh", "Inspector", "inspector", "“I arrived after power returned.”"]],
    0, [
      "Siddharth cut the power and hid the prototype in a falsely labeled scrap shipment.",
      "Deepak drove the prototype away because his truck was loaded during the power outage.",
      "Pranav erased the blueprints while his workstation stayed on battery power.",
      "Siddharth mistook the prototype crate for ordinary scrap and shipped it by mistake.",
      "Rajesh arrived after power returned and mislabeled the crate during the inspection.",
    ], 0, "“Scrap doesn’t weigh that much, does it. A buyer was waiting at the port.”"),
  legacy("The Midnight Message", "A forged midnight message canceled a concert and redirected ticket money. Trace the sender.",
    [["Office", "theatre"], ["Security desk", "security"]],
    [[["Mail terminal", "document", "The forged message was sent from promoter Karan’s machine."], ["Receipt folder", "document", "Redirected refunds lead to Karan’s private account.", { contradicts: true }], ["Waste basket", "document", "A draft cancellation signed by Karan is torn in the basket.", { hidden: true }]],
     [["Stage microphone", "interview", "Singer Aarohi was rehearsing live while the message was sent.", { clears: 0, witness: 0 }], ["Lighting log", "document", "Technician Dev’s console has no email access.", { clears: 2 }], ["Night register", "document", "Only Karan stayed in the office after midnight."]]],
    [["Aarohi", "Singer", "singer", "“There is a full rehearsal recording.”"], ["Karan", "Promoter", "promoter", "“It must have been a technical error.”"], ["Dev", "Technician", "technician", "“My console controls lights only.”"], ["Shreya", "Usher", "cleaner", "“I went home at ten.”"], ["Aditi", "Designer", "assistant", "“I worked from home.”"]],
    1, [
      "Aarohi canceled her own rehearsal to redirect concert ticket refunds.",
      "Dev sent the forged email directly from the stage lighting console after midnight.",
      "Shreya returned after ten to send the fake cancellation from the office terminal.",
      "Karan’s office computer suffered a technical glitch that randomly routed refunds to his account.",
      "Karan stayed after midnight and forged the cancellation to redirect refunds to his private account.",
    ], 4, "“A technical error doesn’t pick a bank account. The hall was losing money — I took what I was owed.”"),
  legacy("The Missing Museum Painting", "The gallery’s moonlit landscape disappeared during a restoration evening. A replacement canvas hides a deliberate switch.",
    [["Gallery", "gallery"], ["Restoration studio", "workshop"]],
    [[["Empty frame", "photo", "The frame was opened with curator Lakshmi’s numbered conservation key."], ["Camera record", "cctv", "Lakshmi entered carrying two canvas cases and left carrying one.", { contradicts: true }], ["Paint fleck", "photo", "A fresh gold fleck matches Lakshmi’s restoration apron.", { hidden: true }]],
     [["Work order", "document", "No removal was authorized. Lakshmi wrote a false transport order."], ["Canvas case", "photo", "The original painting is inside a case labeled with Lakshmi’s initials."], ["Visitor log", "document", "The other staff were attending a recorded training session.", { clears: 1 }]]],
    [["Lakshmi", "Curator", "archivist", "“I moved only an empty frame.”"], ["Varun", "Guide", "courier", "“The training video shows me throughout the evening.”"], ["Ritu", "Artist", "singer", "“I delivered fresh paint before the gallery closed.”"], ["Manoj", "Guard", "guard", "“I stayed at the entrance for the training.”"], ["Pooja", "Registrar", "inspector", "“No transport was approved.”"]],
    0, [
      "Ritu hid the original painting inside her paint delivery crate before the gallery closed.",
      "Manoj left the front entrance unlocked during the training session so an intruder could take it.",
      "Lakshmi forged a transport order and concealed the original inside her initialed canvas case.",
      "Lakshmi carried only an empty frame out after the original painting was misplaced in storage.",
      "Varun skipped the recorded training video to swap the canvas inside the restoration studio.",
    ], 2, "“Two cases in, one out. I couldn’t watch it be sold to a private vault.”"),
  legacy("The Abandoned Laboratory", "An old laboratory’s sealed research vault was opened. Someone used a forged inspection to remove its last data drive.",
    [["Research vault", "vault"], ["Inspection bay", "loading"]],
    [[["Access terminal", "document", "The vault opened with inspector Nisha’s active biometric record."], ["Dust trail", "photo", "The trail leads to Nisha’s inspection vehicle, not the public exit."], ["Hidden receipt", "document", "Nisha signed a private offer to sell the archived research.", { hidden: true }]],
     [["Permit", "document", "The inspection permit was fabricated on Nisha’s issued laptop."], ["Vehicle compartment", "photo", "The missing drive is stored beneath Nisha’s inspection tools."], ["Arrival camera", "cctv", "Every other visitor arrived after the vault had already opened — and Nisha was already inside.", { contradicts: true }]]],
    [["Suresh", "Historian", "professor", "“I arrived at noon.”"], ["Nisha", "Inspector", "inspector", "“The vault was empty when I arrived.”"], ["Kiran", "Engineer", "technician", "“My old access was revoked years ago.”"], ["Mohan", "Archivist", "archivist", "“I catalog only public records.”"], ["Ravi", "Driver", "driver", "“I waited outside the gate.”"]],
    1, [
      "Suresh opened the sealed vault before arriving at noon on the security camera.",
      "Kiran used her revoked access card to extract the data drive before Nisha’s inspection.",
      "Nisha found the vault already empty and stored the tools in her vehicle to report the theft.",
      "Nisha forged the inspection permit to steal and sell the vault’s last data drive.",
      "Ravi drove the data drive out through the gate without Nisha ever entering the vault.",
    ], 3, "“Empty when I arrived… because I emptied it. The research was rotting here.”"),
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
const NAMES = ["Aarav", "Aditi", "Ananya", "Arjun", "Bhavna", "Chirag", "Deepak", "Divya", "Gaurav", "Ishaan", "Kavya", "Kiran", "Lakshmi", "Madhav", "Meera", "Nikhil", "Nisha", "Pranav", "Priya", "Raghav", "Rohan", "Sakshi", "Siddharth", "Sneha", "Tanvi", "Tarun", "Varun", "Vidya", "Vikram", "Zoya"];
const TRAITS = ["a green raincoat", "a red scarf", "a yellow hard hat", "a grey wool cap", "a white lab coat", "a striped umbrella", "a brown satchel"];
const BELONGINGS = ["glove", "reading glasses", "staff lanyard", "pocket torch", "fountain pen"];
const ALIBIS = ["on a recorded video call", "signing the delivery book at the front gate", "on camera in the staff canteen", "at the pharmacy across the street, receipt in hand", "locked out and waiting with the night bus driver"];

/**
 * Builds a mystery from a reusable structure: one culprit with access, a trace and a broken
 * alibi; every other suspect cleared by evidence; one misleading clue with its explanation.
 * complexity 1–3 sets the number of suspects, false leads and decoy explanations.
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
  const wrong = [
    `${who(framed)} dropped the ${belonging} while taking ${object}.`,
    `${who(witness)} invented the hurrying figure to cover their own tracks.`,
    `${C} left ${setting.place} at ${clock(T - 40)} as claimed, and someone else cloned the pass using ${trait}.`,
  ];
  if (level >= 2) {
    wrong.push(`${C} unlocked the ${setting.lock} at ${clock(T + 40)} for a routine check after the incident had already happened.`);
  }
  if (level >= 3) {
    const third = innocents[2] ?? witness;
    wrong.push(`An angry memo proves ${who(third)} slipped out through ${setting.exit} carrying ${crime.container}.`);
  }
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
