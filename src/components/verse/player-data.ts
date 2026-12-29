import {useQuery} from '@tanstack/react-query';
import {publicLeaderboard,type LeaderboardData} from '@/lib/verse/public.functions';
import type {Player} from '@/lib/verse/cloud';

type RankingResult=LeaderboardData&{snapshotFallback?:boolean};

export function rankSnapshotPlayers(players:Player[],playerId:string|null):RankingResult{
 const rows=[...players]
  .sort((a,b)=>b.xp-a.xp||a.name.localeCompare(b.name)||a.id.localeCompare(b.id))
  .map((p,index)=>({
   id:p.id,uid:p.uid??null,name:p.name,avatar:p.avatar,xp:p.xp,weeklyXp:0,gamesPlayed:0,wins:0,
   achievementCount:p.unlocked.length,rank:index+1,
  }));
 return {weekStartsAt:null,rows,currentPlayer:rows.find(p=>p.id===playerId)??null,snapshotFallback:true};
}

export function useRankings(playerId:string|null,players:Player[],ready:boolean,options:{enableWeekly?:boolean}={}){
 const enableWeekly=options.enableWeekly??true;
 const request=(period:'global'|'weekly')=>publicLeaderboard({data:{period,playerId,limit:50}});
 const playerKey=JSON.stringify(players.map(p=>[p.id,p.uid??null,p.name,p.avatar,p.xp,p.unlocked]));
 const global=useQuery<RankingResult>({queryKey:['public-leaderboard','global',playerId,playerKey],queryFn:async()=>{
  try{return await request('global');}
  catch(error){
   if(!ready||!players.length)throw error;
   return rankSnapshotPlayers(players,playerId);
  }
 },staleTime:60_000});
 const weekly=useQuery<LeaderboardData>({
  queryKey:['public-leaderboard','weekly',playerId],
  queryFn:()=>request('weekly'),
  enabled:enableWeekly,
  staleTime:0,
  refetchInterval:enableWeekly?60_000:false,
 });
 return {global,weekly};
}
