import {createServerFn} from '@tanstack/react-start';
import {requireSupabaseAuth} from '@/integrations/supabase/auth-middleware';
import {actionSchema} from './verse/cloud';
export const verseAction=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((value:unknown)=>actionSchema.parse(value)).handler(async({data,context})=>{
 const {data:result,error}=await context.supabase.rpc('verse_action',{action:data.action,payload:data.payload});
 if(error){console.error('Verse action failed',error.code,error.message);throw new Error(error.code==='23505'?'That player name is already taken.':error.message);}
 return result;
});
