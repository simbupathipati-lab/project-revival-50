import {createServerFn} from '@tanstack/react-start';
import {z} from 'zod';

const leaderboardInput=z.object({
 period:z.enum(['global','weekly']),
 playerId:z.uuid().nullable(),
 limit:z.number().int().min(1).max(100).default(50),
});
const leaderboardPlayer=z.object({
 id:z.uuid(),
 uid:z.string().nullish(),
 name:z.string(),
 avatar:z.string(),
 xp:z.number().int().nonnegative(),
 weeklyXp:z.number().int().nonnegative(),
 gamesPlayed:z.number().int().nonnegative(),
 wins:z.number().int().nonnegative(),
 achievementCount:z.number().int().nonnegative(),
 rank:z.number().int().positive(),
});
const leaderboardResponse=z.object({
 weekStartsAt:z.string().nullable(),
 rows:z.array(leaderboardPlayer),
 currentPlayer:leaderboardPlayer.nullable(),
});
const publicProfileResponse=z.object({
 id:z.uuid(),
 uid:z.string().nullish(),
 name:z.string(),
 avatar:z.string(),
 xp:z.number().int().nonnegative(),
 weeklyXp:z.number().int().nonnegative(),
 gamesPlayed:z.number().int().nonnegative(),
 wins:z.number().int().nonnegative(),
 achievementCount:z.number().int().nonnegative(),
 featuredAchievements:z.array(z.string()).max(3),
 globalRank:z.number().int().positive().nullable(),
 weeklyRank:z.number().int().positive().nullable(),
 achievements:z.record(z.string(),z.string().nullable()),
 weekStartsAt:z.string(),
});
export type LeaderboardPlayer=z.infer<typeof leaderboardPlayer>;
export type LeaderboardData=z.infer<typeof leaderboardResponse>;
export type PublicProfile=z.infer<typeof publicProfileResponse>;

async function publicRpc<T>(name:string,payload:Record<string,unknown>,schema:z.ZodType<T>):Promise<T>{
 const url=process.env['SUPABASE_URL'],key=process.env['SUPABASE_PUBLISHABLE_KEY'];
 if(!url||!key)throw new Error('Public player data is unavailable because Supabase is not configured.');
 const response=await fetch(`${url.replace(/\/+$/,'')}/rest/v1/rpc/${name}`,{
  method:'POST',
  headers:{apikey:key,'Content-Type':'application/json'},
  body:JSON.stringify(payload),
 });
 if(!response.ok)throw new Error('Unable to load public player data.');
 return schema.parse(await response.json());
}

export const publicLeaderboard= createServerFn({method:'GET'})
 .inputValidator((value:unknown)=>leaderboardInput.parse(value))
 .handler(({data})=>publicRpc('verse_public_leaderboard',{
  period:data.period,
  player_id:data.playerId,
  row_limit:data.limit,
 },leaderboardResponse));

export const publicPlayerProfile=createServerFn({method:'GET'})
 .inputValidator((value:unknown)=>z.object({playerId:z.uuid()}).parse(value))
 .handler(({data})=>publicRpc('verse_public_profile',{player_id:data.playerId},publicProfileResponse));
