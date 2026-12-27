import {useQuery} from '@tanstack/react-query';
import {publicLeaderboard,type LeaderboardData} from '@/lib/verse/public.functions';

export function useRankings(playerId:string|null){
 const request=(period:'global'|'weekly')=>publicLeaderboard({data:{period,playerId,limit:50}});
 const global=useQuery<LeaderboardData>({queryKey:['public-leaderboard','global',playerId],queryFn:()=>request('global'),staleTime:60_000});
 const weekly=useQuery<LeaderboardData>({queryKey:['public-leaderboard','weekly',playerId],queryFn:()=>request('weekly'),staleTime:60_000});
 return {global,weekly};
}
