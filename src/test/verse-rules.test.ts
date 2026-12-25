import {describe,it,expect} from 'vitest';
import {pour,sorted,gravityScore,detectiveScore,colorScore,shadowPoints,enemyPoints,timeScore,timePowerCost,shadowRoundOver,challengeProgress,sessionReward,makeColorTubes} from '@/lib/verse/rules';
import {localDate} from '@/lib/verse/data';
describe('AKHIL VERSE scoring rules',()=>{
 it('awards gravity survival, collectibles, milestones and perfect levels',()=>expect(gravityScore(10.9,2,1,1,1)).toBe(450));
 it('awards evidence and correct detective reports minus hints and mistakes',()=>expect(detectiveScore(5,1,true,true,1,1)).toBe(500));
 it('awards no-hint detective bonus only after solving',()=>{expect(detectiveScore(0,0,false,false,0,0)).toBe(0);expect(detectiveScore(0,0,true,true,0,0)).toBe(400);});
 it('awards color completion, no undo, target and daily bonuses',()=>expect(colorScore(0,12,24,true)).toBe(525));
 it('removes no-undo and efficiency bonuses when ineligible',()=>expect(colorScore(1,25,24,false)).toBe(150));
 it('awards shadow streaks at three and five with no-hint bonus',()=>{expect(shadowPoints(true,3,false)).toBe(175);expect(shadowPoints(true,5,false)).toBe(225);expect(shadowPoints(true,1,true)).toBe(100);expect(shadowPoints(false,0,false)).toBe(-25);});
 it('awards enemy type points from the brief',()=>expect(['runner','chaser','exploder','tank','elite','boss'].map(enemyPoints)).toEqual([20,20,20,50,100,500]));
 it('awards time chamber, crystal, speed and efficiency bonuses',()=>expect(timeScore(20,10,2,35)).toBe(540));
 it('requires sufficient energy for the selected time power',()=>{expect(timePowerCost('freeze')).toBe(25);expect(timePowerCost('rewind')).toBe(25);expect(timePowerCost('fast')).toBe(20);});
 it('ends survival after lives run out but allows the full round',()=>{expect(shadowRoundOver('Survival',2,6,0)).toBe(true);expect(shadowRoundOver('Round',2,6,0)).toBe(false);expect(shadowRoundOver('Round',5,6,0)).toBe(true);});
});
describe('Color transfer rules',()=>{
 it('moves matching top groups without mutating input',()=>{const input=[[0,1,1],[1],[]];expect(pour(input,0,1)).toEqual([[0],[1,1,1],[]]);expect(input).toEqual([[0,1,1],[1],[]]);});
 it('rejects mismatching, empty, same-tube and full destinations',()=>{expect(pour([[0],[1]],0,1)).toBeNull();expect(pour([[],[1]],0,1)).toBeNull();expect(pour([[1]],0,0)).toBeNull();expect(pour([[1],[1,1,1,1]],0,1)).toBeNull();});
 it('limits transfers to available capacity',()=>expect(pour([[1,1,1],[1,1,1]],0,1)).toEqual([[1,1],[1,1,1,1]]));
 it('requires full uniform tubes for a solved puzzle',()=>{expect(sorted([[0,0,0,0],[]])).toBe(true);expect(sorted([[0,0],[]])).toBe(false);expect(sorted([[0,0,1,0]])).toBe(false);});
 it('builds correct color counts and deterministic daily variants',()=>{for(const n of [3,5,6,8]){const tubes=makeColorTubes(n,20261218);expect(tubes.length).toBe(n+(n>=8?2:1));for(let i=0;i<n;i++)expect(tubes.flat().filter(c=>c===i)).toHaveLength(4);}expect(makeColorTubes(3,20261218)).toEqual(makeColorTubes(3,20261218));expect(makeColorTubes(3,20261219)).not.toEqual(makeColorTubes(3,20261218));});
});
describe('Local progression',()=>{
 it('grants a daily reward once per local date',()=>{const first=challengeProgress(undefined,'2026-12-18',1,1);expect(first.reward).toBe(true);expect(challengeProgress(first,'2026-12-18',1,1).reward).toBe(false);expect(challengeProgress(first,'2026-12-19',1,1).reward).toBe(true);});
 it('tracks partial chamber progress and configurable targets',()=>{expect(challengeProgress(undefined,'2026-12-18',1,3).progress).toBe(1);expect(challengeProgress(undefined,'2026-12-18',1,3).reward).toBe(false);});
 it('never rewards an achievement twice',()=>{expect(sessionReward(1000,50,[],['first','first','score'],50,150)).toBe(400);expect(sessionReward(1000,50,['first','score'],['first','score'],50,0)).toBe(150);});
 it('uses local calendar values consistently',()=>expect(localDate(new Date(2026,11,18,23,59))).toBe('2026-12-18'));
});
import {levelInfo} from '@/lib/verse/data';
describe('Player levels',()=>{
 it('gives one level per 500 XP and titles by level',()=>{expect(levelInfo(0)).toMatchObject({level:1,into:0,title:'Explorer'});expect(levelInfo(1250)).toMatchObject({level:3,into:250,title:'Challenger'});expect(levelInfo(2000)).toMatchObject({level:5,title:'Veteran'});});
});
