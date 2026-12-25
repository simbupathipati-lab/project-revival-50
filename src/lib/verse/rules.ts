export function pour(tubes:number[][],from:number,to:number):number[][]|null {
 if(from===to) return null;
 const src=tubes[from],dst=tubes[to];
 if(!src?.length||!dst||dst.length>=4) return null;
 const color=src[src.length-1];
 if(color===undefined||(dst.length&&dst[dst.length-1]!==color)) return null;
 let n=0;for(let i=src.length-1;i>=0&&src[i]===color;i--)n++;
 n=Math.min(n,4-dst.length);
 const next=tubes.map(t=>[...t]);next[from]?.splice(src.length-n,n);next[to]?.push(...Array<number>(n).fill(color));return next;
}
export function sorted(tubes:number[][]){return tubes.every(t=>!t.length||(t.length===4&&t.every(c=>c===t[0])));}
export function gravityScore(seconds:number,coins:number,orbs:number,milestones:number,perfectLevels:number){return Math.floor(seconds)*5+coins*25+orbs*50+milestones*100+perfectLevels*200;}
export function detectiveScore(evidence:number,hidden:number,correct:boolean,explanation:boolean,hints:number,wrong:number){return Math.max(0,evidence*50+hidden*25+(correct?200:0)+(explanation?100:0)+(correct&&hints===0?100:0)-hints*25-wrong*50);}
export function colorScore(undos:number,moves:number,target:number,daily:boolean){return 150+(undos===0?100:0)+(moves<=target?75:0)+(daily?200:0);}
export function shadowPoints(correct:boolean,streak:number,hint:boolean){return correct?100+(hint?0:25)+(streak===3?50:0)+(streak===5?100:0):-25;}
export function enemyPoints(type:string){return type==='boss'?500:type==='elite'?100:type==='tank'?50:20;}
export function timeScore(seconds:number,actions:number,crystals:number,target:number,hints=0){return 200+(hints===0?100:0)+crystals*25+(seconds<target?100:0)+Math.max(0,100-Math.floor(actions));}
export function timePowerCost(power:string){return power==='fast'?20:25;}
export function shadowRoundOver(mode:string,index:number,count:number,lives:number){return index>=count-1||(mode==='Survival'&&lives<=0);}
export function challengeProgress(previous:{date:string;progress:number;claimed:boolean}|undefined,date:string,amount:number,target:number){const current=previous?.date===date?previous:{date,progress:0,claimed:false};const progress=current.progress+Math.max(0,amount);const reward=progress>=target&&!current.claimed;return {date,progress,claimed:current.claimed||reward,reward};}
export function sessionReward(score:number,base:number,unlocked:string[],earned:string[],badgeReward:number,dailyReward:number){return base+Math.floor(Math.max(0,score)/10)+[...new Set(earned)].filter(a=>!unlocked.includes(a)).length*badgeReward+dailyReward;}
export function makeColorTubes(n:number,seed:number){const colors=Array.from({length:n},(_,i)=>(i+seed)%n);const tubes=colors.map((color,i)=>[color,color,colors[(i+1)%n]??0,colors[(i+1)%n]??0]);tubes.push([]);if(n>=8)tubes.push([]);for(let i=0;i<seed%n;i++){const first=tubes.shift();if(first)tubes.push(first);}return tubes;}
