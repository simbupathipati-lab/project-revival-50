const gravity={url:'/artwork/akhil-gravity.webp'};
const detective={url:'/artwork/akhil-detective.webp'};
const time={url:'/artwork/akhil-time.webp'};
const color={url:'/artwork/akhil-color.webp'};
const shadow={url:'/artwork/akhil-shadow.webp'};
const survivor={url:'/artwork/akhil-survivor.webp'};
export const BRAND_NAME='Akhil Verse';
export const CONTACT_EMAIL='simbupathipati@gmail.com';
export const games = [
 {id:'gravity',name:'Gravity Flip',category:'Arcade',color:'#00d9ff',image:gravity.url,screenshot:'/artwork/gameplay-gravity.webp',tag:'ENDLESS RUNNER',description:'Defy gravity. Dodge danger. Go further.',detail:'Run through an endless neon tunnel. Switch between floor and ceiling, collect coins and energy, and protect your three lives.',controls:'SPACE / W to flip · A / D to shift · ESC to pause',touchControls:'Tap tunnel or Flip gravity · ← / → buttons to shift'},
 {id:'detective',name:'Detective Case Files',category:'Mystery',color:'#f2b653',image:detective.url,screenshot:'/artwork/gameplay-detective.webp',tag:'STORY DRIVEN',description:'Every clue tells a story. Find the truth.',detail:'Explore original fictional crime scenes, collect evidence and interview suspects. Connect the clues and submit a reasoned accusation.',controls:'Click markers to examine · E next clue · zoom for hidden details · ENTER to confirm · ESC to pause',touchControls:'Tap numbered markers · use zoom slider for hidden clues · switch tabs above'},
 {id:'time',name:'Time Traveler',category:'Strategy',color:'#a78bfa',image:time.url,screenshot:'/artwork/gameplay-time.webp',tag:'BEND REALITY',description:'Rewind the past. Rewrite your future.',detail:'Run and jump through five chambers from an ancient temple to an orbital time machine. Freeze hazards, accelerate energy mechanisms and rewind your recorded movements to reach the exit.',controls:'A / D or arrows to run · W / SPACE to jump · Q rewind · E freeze · R fast-forward · ESC pause',touchControls:'D-pad to move & jump · tap Rewind, Freeze or Fast-forward'},
 {id:'color',name:'Color Chaos',category:'Puzzle',color:'#ec73d1',image:color.url,screenshot:'/artwork/gameplay-color.webp',tag:'BRAIN TRAINING',description:'A little color. A lot of possibilities.',detail:'Pour matching top-color groups between glass tubes. Every tube holds four measures. Every lab starts thoroughly mixed and is always solvable — sort all colors using logic, hints and undo.',controls:'Click source, then destination · U undo · R restart · ESC pause',touchControls:'Tap source tube, then destination tube · use Undo, Hint & Reset below'},
 {id:'shadow',name:'Shadow Detective',category:'Observation',color:'#829bf6',image:shadow.url,screenshot:'/artwork/gameplay-shadow.webp',tag:'LOOK CLOSER',description:'Trust your eyes. Uncover the unknown.',detail:'Sweep your torch through dark rooms to uncover hidden silhouettes, identify each one, then work out who cast them. Build a streak, use limited hints and complete the round with three lives.',controls:'Move the light and click shadows · W / S select · ENTER confirm · H hint · ESC pause',touchControls:'Drag finger to move torch · tap shadows & answer buttons · tap Hint'},
 {id:'survivor',name:'Last Survivor',category:'Action',color:'#6ce5a1',image:survivor.url,screenshot:'/artwork/gameplay-survivor.webp',tag:'SURVIVE THE WAVES',description:'Outnumbered. Never outmatched.',detail:'Move, aim and fire through enemy waves. Dash away from danger, collect shields and health, and unleash your energy blast.',controls:'WASD / arrows move · mouse aim / click fire · SPACE special · SHIFT dash · ESC pause',touchControls:'D-pad to move · drag arena or hold Attack to aim & fire · tap Special or Dash'},
] as const;
export type GameId = typeof games[number]['id'];
export const gamingAvatars=['🎮','👨‍🚀','🤖','🦊','🐱','🐉','👾','🦉','🧙','🥷','🦁','🐺','🚀','⚡','🌙','💎'] as const;
export const achievements = [
 {id:'first',name:'First Victory',desc:'Win your first game',icon:'🏆'},
 {id:'score',name:'Score Hunter',desc:'Score 1,000 in one session',icon:'🎯'},
 {id:'perfect',name:'Perfectionist',desc:'Win without a mistake',icon:'💎'},
 ...games.map(g=>({id:g.id,name: g.id==='detective'?'Detective Master':g.id==='gravity'?'Gravity Master':g.id==='time'?'Time Master':g.id==='color'?'Color Expert':g.id==='shadow'?'Shadow Expert':'Last Survivor',desc:`Win a ${g.name} session`,icon: g.id==='gravity'?'⚡':g.id==='detective'?'🔎':g.id==='time'?'⏳':g.id==='color'?'🧪':g.id==='shadow'?'🌙':'🛡️'})),
 {id:'daily',name:'Daily Player',desc:'Complete a daily challenge',icon:'🔥'},
 {id:'streak3',name:'On a Roll',desc:'Play three days in a row',icon:'📅'},
 {id:'streak7',name:'Unstoppable',desc:'Play seven days in a row',icon:'☄️'},
 {id:'veteran',name:'Verse Veteran',desc:'Finish 25 sessions',icon:'🎖️'},
 {id:'explorer',name:'World Explorer',desc:'Win in all six games',icon:'🌌'},
 {id:'level5',name:'Rising Star',desc:'Reach level 5',icon:'⭐'},
];
export function achievementRarity(id:string){return id==='explorer'||id==='streak7'?'Legendary':id==='veteran'||id==='level5'||id==='streak3'?'Epic':['gravity','detective','time','color','shadow','survivor','perfect'].includes(id)?'Rare':'Common';}
/** 500 XP per level; the title changes as the player climbs. */
export function levelInfo(xp:number){const safe=Math.max(0,Math.floor(xp)),level=Math.floor(safe/500)+1;return {level,into:safe%500,need:500,title:level>=20?'Legend':level>=10?'Champion':level>=5?'Veteran':level>=3?'Challenger':'Explorer'};}
export function meta(title:string,description:string){return {meta:[{title:`${title} | ${BRAND_NAME}`},{name:'description',content:description},{property:'og:title',content:`${title} | ${BRAND_NAME}`},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};}
export function localDate(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}

export const gameInstructions:Record<GameId,string>={
 gravity:'Start with three lives. Avoid spikes, lasers, mines, saws and gaps; every pattern is random but always passable; shields protect you for five seconds. Earn 5 points per second, 25 per coin, 50 per orb, 100 per distance milestone and 200 per perfect level. Speed increases with distance. The run ends after all lives are lost.',
 detective:'Examine scene markers, zoom in for hidden clues, challenge statements, connect evidence on the board and collect at least three clues, then name a suspect and submit an explanation. Evidence earns 50 points, hidden clues 25, the correct suspect 200, explanation 100 and no hints 100. Hints cost 25 and incorrect reports 50. Solve and save one case or continue through all seven case files — classic cases alternate with newly generated ones; failed attempts end the investigation.',
 time:'Reach all five chamber exits, each in a different period. Jump onto ledges and lifts, cross the collapsing bridge and hold timed gates open. Use recorded rewind, limited freeze and fast-forward to control mechanisms; frozen hazards cannot hurt you. Time powers cost 20–25 energy; energy regenerates. Hazards return you to the checkpoint. Each chamber earns 200 points, no hints 100, crystals 25, beating the target time 100, plus action efficiency.',
 color:'Each tube holds four measures. Pour matching top-color groups into an empty or matching tube. Sort every color. Earn 150 for completion, 100 without undo, 75 within the move target and 200 for a daily puzzle. Classic allows unlimited attempts; Challenge has a move limit and Timed has a countdown. U undoes, R resets and Enter pours into the first legal destination.',
 shadow:'Each room hides three shadows and one secret (+50). Find them with your light, identify each silhouette, then name the one visitor who accounts for all three — every answer counts as a question. Correct answers earn 100, no hint adds 25, streaks of three add 50 and five add 100. Wrong answers subtract 25, with a score floor of zero. Survival ends after three mistakes; Round lets you finish every question. W/S select, Enter confirms and H requests a hint.',
 survivor:'Aim and fire, dash to evade enemies, and spend 40 energy on a nearby blast. Each wave rebuilds the arena with cover, explosive barrels and traps, and may bring a blackout, a swarm, a meteor storm or a toxic leak; warnings always come first. Pick up health and shields. Normal enemies earn 20 points, tanks 50, elites 100, bosses 500; clearing a wave adds 150 and each survival second adds 5. Wave challenge lasts five waves, Boss challenge three. Classic continues until health reaches zero.',
};
