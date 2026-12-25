export type Shadow = { name: string; path: string; explanation: string; options: string[]; stroke?: boolean };

/** The original twelve silhouettes plus ten new ones. */
export const shadows: Shadow[] = [
  { name: "Bicycle", stroke: true, path: "M35 75a22 22 0 1 0 1 0m83 0a22 22 0 1 0 1 0M36 98l28-45 26 45H36l40-1 24-48h20M58 50h18M112 49l9 48", explanation: "Two wheels, a triangular frame and tall handlebars identify a bicycle.", options: ["Bicycle", "Car", "Chair", "Table"] },
  { name: "Rabbit", path: "M53 86Q34 45 47 18Q58 8 63 28L69 65Q74 21 84 15Q96 10 97 28L87 77Q128 70 135 104Q136 135 100 137H59Q23 135 25 109Q24 88 53 86ZM127 103Q150 88 149 112Q147 125 130 121", explanation: "The long upright ears and compact rounded body are a rabbit’s distinctive outline.", options: ["Rabbit", "Cat", "Dog", "Fox"] },
  { name: "Giraffe", path: "M31 90h70L112 32l-5-14 8-8 11 8 15 7-2 13-13 3-8 70-5 34h-12l1-34H55l-5 34H37l1-44-14-4 1-12z", explanation: "A very long neck, a small head and four tall legs identify the giraffe.", options: ["Horse", "Giraffe", "Elephant", "Deer"] },
  { name: "Umbrella", path: "M18 75Q80-25 142 75Q129 59 116 75Q99 60 81 75Q62 59 47 75Q32 61 18 75ZM78 74v49Q77 149 58 139Q49 135 52 123", explanation: "A wide domed canopy and a curved handle form an umbrella.", options: ["Mushroom", "Umbrella", "Lamp", "Tree"] },
  { name: "Guitar", path: "M71 66l-8-6-4-29 8-14 16 1 3 18-10 28 9 12Q106 73 110 93Q113 117 91 138Q72 152 49 135Q28 116 39 95Q44 78 59 80l12-14ZM70 61l4-25", explanation: "The narrow neck and curved hollow body identify a guitar.", options: ["Violin", "Guitar", "Spoon", "Racket"] },
  { name: "Teapot", path: "M41 65Q44 50 63 49h36q23 4 23 41q-1 32-27 37H53Q29 120 31 87L8 66l29 8M121 71q39-10 30 26q-5 19-30 13M57 44h43l-9-12H68z", explanation: "A pouring spout, rounded body and side handle make this a teapot.", options: ["Teapot", "Watering can", "Mug", "Kettle"] },
  { name: "Airplane", path: "M75 12h10l7 54 56 30v13L93 95l-1 30 17 13v10l-28-8-29 8v-10l18-13-1-30-58 14V96l57-30z", explanation: "The long fuselage, swept wings and tail fins identify an airplane.", options: ["Bird", "Airplane", "Rocket", "Dragonfly"] },
  { name: "Key", stroke: true, path: "M40 33a27 27 0 1 0 0 54a27 27 0 1 0 0-54M65 70l75 55-12 14-14-12-12 10-13-10 12-10-45-33", explanation: "A round bow and a toothed shaft identify a key.", options: ["Key", "Spoon", "Wrench", "Magnifying glass"] },
  { name: "Elephant", path: "M20 70Q39 41 87 57Q128 42 140 78l8 38-8 13-12-35-9 8v36h-16v-31H57v31H40V98L24 91zM119 68q-26-29-31 8q5 28 27 8", explanation: "A broad body, large ear and extended trunk identify the elephant.", options: ["Rhino", "Elephant", "Hippo", "Bear"] },
  { name: "Anchor", stroke: true, path: "M75 27a12 12 0 1 0 1 0M75 51v78M43 66h65M76 132Q26 130 25 87l-12 11 15-33 17 32-13-9Q34 116 75 123Q118 116 120 88l-14 9 18-32 15 33-12-11Q125 130 76 132", explanation: "A central shank, crossbar and two curved flukes identify an anchor.", options: ["Anchor", "Trident", "Hook", "Sword"] },
  { name: "Butterfly", path: "M78 74Q36 9 18 29Q-3 62 51 88Q6 111 23 132Q45 157 79 101Q110 156 133 130Q153 104 108 88Q164 57 140 28Q120 8 83 74M80 65v50M78 66l-9-19M83 66l10-19", explanation: "Two paired wings and a thin central body identify the butterfly.", options: ["Butterfly", "Moth", "Dragonfly", "Flower"] },
  { name: "Castle", path: "M15 50V23h15v14h15V23h15v31h40V23h15v14h15V23h15v27l-9 14v76H97v-35q-16-22-32 0v35H24V64z", explanation: "Battlement towers and a central archway identify a castle.", options: ["Castle", "Bridge", "Factory", "House"] },
  { name: "Lantern", path: "M72 30V18a8 8 0 0 1 16 0v12h12l6 14H54l6-14zM58 48h44l8 70H50zM64 122h32l6 14H58z", explanation: "A carrying loop, a flared glass body and a flat base identify a lantern.", options: ["Lantern", "Bottle", "Bell", "Birdcage"] },
  { name: "Top hat", path: "M52 34h56v66H52zM26 100h108v16H26z", explanation: "A tall flat crown above a wide brim identifies a top hat.", options: ["Bucket", "Top hat", "Drum", "Chimney"] },
  { name: "Bottle", path: "M70 12h20v32q18 10 18 34v62q0 8-8 8H60q-8 0-8-8V78q0-24 18-34z", explanation: "A narrow neck widening into straight shoulders identifies a bottle.", options: ["Vase", "Candle", "Bottle", "Lantern"] },
  { name: "Bell", path: "M80 18a9 9 0 0 1 9 10q29 12 29 60l14 24H28l14-24q0-48 29-60a9 9 0 0 1 9-10zM66 118a14 14 0 0 0 28 0z", explanation: "A flared mouth, rounded shoulders and a clapper below identify a bell.", options: ["Helmet", "Bell", "Lamp shade", "Mushroom"] },
  { name: "Candle", path: "M66 68h28v72H66zM80 20q15 22 0 44q-15-22 0-44zM54 140h52v9H54z", explanation: "A straight stick with a teardrop flame on a small dish identifies a candle.", options: ["Pencil", "Candle", "Rocket", "Lighthouse"] },
  { name: "Boot", path: "M56 18h38v72l40 22q8 6 8 20v10H56z", explanation: "A tall shaft meeting a long sole with a low heel identifies a boot.", options: ["Sock", "Boot", "Iron", "Chair"] },
  { name: "Alarm clock", path: "M80 38a48 48 0 1 0 .1 0zM42 42L26 26l14-11 17 15zM118 42l16-16-14-11-17 15zM50 126l-10 18h13l9-13zM110 126l10 18h-13l-9-13z", explanation: "A round face with two bells on top and two small feet identifies an alarm clock.", options: ["Alarm clock", "Compass", "Owl", "Kettle"] },
  { name: "Crown", path: "M24 122V54l28 32 28-52 28 52 28-32v68z", explanation: "A band rising into pointed peaks identifies a crown.", options: ["Fence", "Crown", "Mountain range", "Comb"] },
  { name: "Ladder", stroke: true, path: "M52 14v132M108 14v132M52 38h56M52 66h56M52 94h56M52 122h56", explanation: "Two long rails joined by evenly spaced rungs identify a ladder.", options: ["Ladder", "Railway", "Fence", "Bookshelf"] },
  { name: "Hourglass", path: "M42 14h76v11H42zM42 135h76v11H42zM50 25h60q0 34-22 55q22 21 22 55H50q0-34 22-55q-22-21-22-55z", explanation: "Two bulbs pinched at a narrow waist between flat ends identify an hourglass.", options: ["Goblet", "Hourglass", "Spool", "Vase"] },
];

export type ShadowScene = {
  title: string; place: string; hue: number;
  /** The three shadows hidden in the room, plus one smaller secret shadow. */
  objects: [string, string, string]; secret: string;
  /** Who was known to carry what. Exactly one visitor accounts for all three shadows. */
  visitors: { name: string; items: string[] }[];
  answer: number; explanation: string;
};

export const shadowScenes: ShadowScene[] = [
  { title: "The Lighthouse at Low Tide", place: "the lighthouse store room", hue: 205, objects: ["Anchor", "Lantern", "Key"], secret: "Hourglass", answer: 0,
    visitors: [{ name: "Keeper Orrin", items: ["Lantern", "Key", "Anchor", "Hourglass"] }, { name: "Pilot Maren", items: ["Key", "Lantern", "Umbrella"] }, { name: "Ferryman Tully", items: ["Anchor", "Boot", "Bottle"] }],
    explanation: "Maren carries a key and a lantern too, but never an anchor. Only Keeper Orrin was mending the mooring anchor with his lantern and tower key." },
  { title: "The Silent Conservatory", place: "the music conservatory", hue: 280, objects: ["Guitar", "Teapot", "Umbrella"], secret: "Top hat", answer: 0,
    visitors: [{ name: "Madame Voss", items: ["Guitar", "Teapot", "Umbrella", "Top hat"] }, { name: "Dr. Pell", items: ["Umbrella", "Teapot", "Bicycle"] }, { name: "The tutor", items: ["Guitar", "Candle", "Key"] }],
    explanation: "Dr. Pell brought an umbrella and takes tea, but cannot play. Only Madame Voss came with a guitar, her teapot and an umbrella." },
  { title: "The Toymaker’s Attic", place: "the toymaker’s attic", hue: 32, objects: ["Rabbit", "Castle", "Bicycle"], secret: "Bell", answer: 1,
    visitors: [{ name: "The collector", items: ["Castle", "Elephant", "Crown"] }, { name: "The apprentice", items: ["Rabbit", "Castle", "Bicycle", "Bell"] }, { name: "The courier", items: ["Bicycle", "Rabbit", "Bottle"] }],
    explanation: "The courier rides a bicycle and delivered a toy rabbit, but the castle was never his. Only the apprentice worked on all three." },
  { title: "The Explorer’s Study", place: "the explorer’s study", hue: 150, objects: ["Giraffe", "Elephant", "Airplane"], secret: "Key", answer: 2,
    visitors: [{ name: "The zookeeper", items: ["Giraffe", "Elephant", "Rabbit"] }, { name: "The aviator", items: ["Airplane", "Anchor", "Hourglass"] }, { name: "The cartographer", items: ["Airplane", "Giraffe", "Elephant", "Key"] }],
    explanation: "The zookeeper knows the animals but owns no model airplane. Only the cartographer kept both carvings and the airplane on the desk." },
  { title: "Midnight in the Clock Tower", place: "the clock tower loft", hue: 222, objects: ["Alarm clock", "Bell", "Ladder"], secret: "Candle", answer: 0,
    visitors: [{ name: "The bell-ringer", items: ["Bell", "Ladder", "Alarm clock", "Candle"] }, { name: "The clockmaker", items: ["Alarm clock", "Ladder", "Hourglass"] }, { name: "The chimney sweep", items: ["Ladder", "Boot", "Top hat"] }],
    explanation: "The clockmaker brought a clock and climbs the ladder to the dial, but never touches the bell. Only the bell-ringer accounts for all three." },
  { title: "The Royal Cellar", place: "the royal cellar", hue: 345, objects: ["Crown", "Bottle", "Candle"], secret: "Key", answer: 1,
    visitors: [{ name: "The cellarman", items: ["Bottle", "Candle", "Boot"] }, { name: "The steward", items: ["Bottle", "Candle", "Crown", "Key"] }, { name: "The jeweller", items: ["Crown", "Key", "Hourglass"] }],
    explanation: "The cellarman works by candle among the bottles but may not touch the crown. Only the steward carried all three." },
  { title: "The Glasshouse After Rain", place: "the botanical glasshouse", hue: 120, objects: ["Butterfly", "Boot", "Top hat"], secret: "Umbrella", answer: 2,
    visitors: [{ name: "The lepidopterist", items: ["Butterfly", "Bottle", "Lantern"] }, { name: "The visitor", items: ["Top hat", "Boot", "Candle"] }, { name: "The head gardener", items: ["Boot", "Top hat", "Butterfly", "Umbrella"] }],
    explanation: "The visitor arrived in boots and a top hat but had no butterfly with him. Only the head gardener matches every shadow." },
];

export const shadowByName = (name: string) => shadows.find((s) => s.name === name);

/** Reasons a scene would be unfair: unknown shadows, or not exactly one visitor who fits. */
export function sceneProblems(scene: ShadowScene): string[] {
  const problems: string[] = [];
  for (const name of [...scene.objects, scene.secret, ...scene.visitors.flatMap((v) => v.items)]) if (!shadowByName(name)) problems.push(`unknown shadow ${name}`);
  const fits = scene.visitors.map((v, i) => (scene.objects.every((o) => v.items.includes(o)) ? i : -1)).filter((i) => i >= 0);
  if (fits.length !== 1 || fits[0] !== scene.answer) problems.push("exactly one visitor must account for all three shadows");
  if (!scene.visitors[scene.answer]?.items.includes(scene.secret)) problems.push("the secret shadow must support the answer");
  if (scene.objects.includes(scene.secret)) problems.push("the secret shadow must differ from the main three");
  if (!scene.visitors.some((v, i) => i !== scene.answer && scene.objects.filter((o) => v.items.includes(o)).length === 2)) problems.push("needs a misleading near-match");
  return problems;
}
