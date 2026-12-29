import {createServerFn} from '@tanstack/react-start';
import {getRequest} from '@tanstack/react-start/server';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {actionSchema} from './verse/cloud';
import {achievements,gamingAvatars,type GameId} from './verse/data';
import {checkAdminRateLimit,isAdminAction,validateSelfActionGuard} from './verse/admin-tools';
import {validateGameResult} from './verse/score-validation';
import {validateCustomUid} from './verse/uid';

type TrackedRun={userId:string;game:GameId;startedAt:number};
const activeRuns=new Map<string,TrackedRun>();
const MAX_TRACKED_RUNS=5000;
function trackRun(runId:string,entry:TrackedRun){
 if(activeRuns.size>=MAX_TRACKED_RUNS){
  const oldest=activeRuns.keys().next().value;
  if(oldest)activeRuns.delete(oldest);
 }
 activeRuns.set(runId,entry);
}

export const verseAction=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((value:unknown)=>actionSchema.parse(value)).handler(async({data,context})=>{
 if(isAdminAction(data.action)){
  const selfError=validateSelfActionGuard(data,context.userId);
  if(selfError)throw new Error(selfError);
  const limit=checkAdminRateLimit(context.userId,data.action);
  if(!limit.allowed){
   const seconds=Math.ceil(limit.retryAfterMs/1000);
   throw new Error(`Too many administrator requests. Please wait ${seconds}s and try again.`);
  }
 }
 if(data.action==='finish'){
  const {runId,score,metric,won,perfect}=data.payload;
  let game:GameId|null=null;
  let elapsedSeconds:number|null=null;
  const cached=activeRuns.get(runId);
  if(cached&&cached.userId===context.userId){
   game=cached.game;
   elapsedSeconds=(Date.now()-cached.startedAt)/1000;
  }
  const {data:runRow,error:runErr}=await context.supabase.from('game_runs').select('game,started_at,finished').eq('id',runId).maybeSingle();
  if(!runErr&&runRow){
   if(runRow.finished)throw new Error('This session has already been recorded.');
   game=runRow.game as GameId;
   const startedMs=Date.parse(runRow.started_at);
   if(Number.isFinite(startedMs))elapsedSeconds=(Date.now()-startedMs)/1000;
  }
  if(game){
   const check=validateGameResult(game,{score,metric,won,perfect},elapsedSeconds);
   if(!check.ok){
    console.warn('[SCORE_REJECTED]',JSON.stringify({userId:context.userId,runId,game,score,metric,won,perfect,elapsedSeconds,reason:check.reason,at:new Date().toISOString()}));
    throw new Error(`Score rejected: ${check.reason}`);
   }
  }else if(perfect&&!won){
   throw new Error('Score rejected: A lost session cannot be marked perfect.');
  }
 }
 const {data:result,error}=await context.supabase.rpc('verse_action',{action:data.action,payload:data.payload});
 if(error){
  console.error('Verse action failed',error.code,error.message);
  if(isAdminAction(data.action)){
   console.warn('[ADMIN_AUDIT_DENIED]',JSON.stringify({actorId:context.userId,action:data.action,code:error.code,at:new Date().toISOString()}));
  }
  if(error.code==='23505')throw new Error('That player name is already taken.');
  if(error.code==='42501')throw new Error('You do not have permission to perform that action.');
  if(error.code==='22P02'||error.code==='23514')throw new Error('Please check your input and try again.');
  throw new Error('Unable to complete that action. Please try again.');
 }
 if(data.action==='start'){
  const createdRunId=(result as {runId?:string}|null)?.runId;
  if(createdRunId)trackRun(createdRunId,{userId:context.userId,game:data.payload.game,startedAt:Date.now()});
 }else if(data.action==='finish'){
  activeRuns.delete(data.payload.runId);
 }
 if(isAdminAction(data.action)){
  const targetId='id' in data.payload?data.payload.id:null;
  console.info('[ADMIN_AUDIT]',JSON.stringify({actorId:context.userId,action:data.action,targetId,at:new Date().toISOString()}));
 }
 return result;
});

const profileCustomizationSchema=z.object({
 name:z.string().trim().min(3).max(24),
 avatar:z.enum(gamingAvatars),
 featuredAchievements:z.array(z.string().min(1).max(24)).max(3).refine(ids=>new Set(ids).size===ids.length,'Choose each featured achievement once.').refine(ids=>ids.every(id=>achievements.some(a=>a.id===id)),'Unknown achievement.'),
 uid:z.string().max(32).nullish(),
});
export const customizeVerseProfile=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((value:unknown)=>profileCustomizationSchema.parse(value)).handler(async({data})=>{
 const uidCheck=validateCustomUid(data.uid);
 if(!uidCheck.ok)throw new Error(uidCheck.reason);
 const request=getRequest(),url=process.env['SUPABASE_URL'],key=process.env['SUPABASE_PUBLISHABLE_KEY'],authorization=request?.headers.get('authorization');
 if(!url||!key||!authorization)throw new Error('Unable to save your player profile.');
 const endpoint=`${url.replace(/\/+$/,'')}/rest/v1/rpc/verse_profile_customize`;
 const headers={apikey:key,Authorization:authorization,'Content-Type':'application/json'};
 const baseBody={player_name:data.name,player_avatar:data.avatar,featured_achievements:data.featuredAchievements};
 let response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify({...baseBody,player_uid:uidCheck.uid})});
 if(response.status===404&&uidCheck.uid===null){
  response=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(baseBody)});
 }
 if(!response.ok){
  const bodyText=await response.text().catch(()=>'');
  console.error('Profile customization failed',response.status,bodyText);
  if(response.status===404&&uidCheck.uid!==null){
   throw new Error('Custom UID is not enabled in the database yet. Run docs/supabase-uid-upgrade.sql in Supabase SQL Editor.');
  }
  if(response.status===409){
   throw new Error(bodyText.includes('profiles_uid_idx')?'That UID is already taken.':'That player name is already taken.');
  }
  if(response.status===400&&bodyText.toLowerCase().includes('uid')){
   throw new Error('Please check your UID rules and try again.');
  }
  throw new Error('Unable to save your player profile.');
 }
 return await response.json();
});
