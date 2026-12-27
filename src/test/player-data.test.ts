import {describe,it,expect} from 'vitest';
import {rankSnapshotPlayers} from '@/components/verse/player-data';
import type {Player} from '@/lib/verse/cloud';

const player=(id:string,name:string,xp:number):Player=>({id,name,avatar:'🎮',xp,unlocked:[],featuredAchievements:[]});

describe('Snapshot leaderboard fallback',()=>{
 it('ranks the players available in a signed-in snapshot, including a two-player board',()=>{
  const result=rankSnapshotPlayers([player('second','Nova',400),player('first','Astra',900)],'second');
  expect(result.rows.map(({name,rank})=>[name,rank])).toEqual([['Astra',1],['Nova',2]]);
  expect(result.currentPlayer?.name).toBe('Nova');
  expect(result.snapshotFallback).toBe(true);
 });

 it('keeps equal-XP players ranked deterministically without inventing weekly XP',()=>{
  const result=rankSnapshotPlayers([player('b','Boreal',250),player('a','Astra',250)],null);
  expect(result.rows.map(({name,rank,weeklyXp})=>[name,rank,weeklyXp])).toEqual([['Astra',1,0],['Boreal',2,0]]);
 });
});
