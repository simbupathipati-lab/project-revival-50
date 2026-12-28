import {createServerFn} from '@tanstack/react-start';
import {getRequest} from '@tanstack/react-start/server';
import {z} from 'zod';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {actionSchema} from './verse/cloud';
import {achievements,gamingAvatars} from './verse/data';
export const verseAction=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((value:unknown)=>actionSchema.parse(value)).handler(async({data,context})=>{
 const {data:result,error}=await context.supabase.rpc('verse_action',{action:data.action,payload:data.payload});
 if(error){
  console.error('Verse action failed',error.code,error.message);
  if(error.code==='23505')throw new Error('That player name is already taken.');
  if(error.code==='42501')throw new Error('You do not have permission to perform that action.');
  if(error.code==='22P02'||error.code==='23514')throw new Error('Please check your input and try again.');
  throw new Error('Unable to complete that action. Please try again.');
 }
 return result;
});

const profileCustomizationSchema=z.object({
 name:z.string().trim().min(3).max(24),
 avatar:z.enum(gamingAvatars),
 featuredAchievements:z.array(z.string().min(1).max(24)).max(3).refine(ids=>new Set(ids).size===ids.length,'Choose each featured achievement once.').refine(ids=>ids.every(id=>achievements.some(a=>a.id===id)),'Unknown achievement.'),
});
export const customizeVerseProfile=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((value:unknown)=>profileCustomizationSchema.parse(value)).handler(async({data})=>{
 const request=getRequest(),url=process.env['SUPABASE_URL'],key=process.env['SUPABASE_PUBLISHABLE_KEY'],authorization=request?.headers.get('authorization');
 if(!url||!key||!authorization)throw new Error('Unable to save your player profile.');
 const response=await fetch(`${url.replace(/\/+$/,'')}/rest/v1/rpc/verse_profile_customize`,{method:'POST',headers:{apikey:key,Authorization:authorization,'Content-Type':'application/json'},body:JSON.stringify({player_name:data.name,player_avatar:data.avatar,featured_achievements:data.featuredAchievements})});
 if(!response.ok){console.error('Profile customization failed',response.status);throw new Error(response.status===409?'That player name is already taken.':'Unable to save your player profile.');}
 return await response.json();
});
