import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {useQuery,useQueryClient,useMutation} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {useRouter} from '@tanstack/react-router';
import {supabase} from '@/integrations/supabase/client';
import {customizeVerseProfile,verseAction} from '@/lib/verse.functions';
import {decodeSnapshot,initial,configSchema,actionSchema,type State,type Admin,type Player,type Result,type CloudAction} from '@/lib/verse/cloud';
import {achievements,type GameId} from '@/lib/verse/data';
export type {Result} from '@/lib/verse/cloud';
export function challengeConfig(admin:Admin,id:GameId){return admin.challenges[id]??{target:id==='gravity'?10:id==='survivor'?3:id==='shadow'?5:1,reward:150};}
const pendingLabels:Record<CloudAction['action'],string>={
 profile:'Saving profile…',
 settings:'Saving settings…',
 start:'Starting session…',
 finish:'Saving score…',
 admin_config:'Saving admin changes…',
 delete_player:'Deleting player…',
 delete_result:'Removing score…',
 reset_daily:'Resetting daily progress…',
 set_role:'Updating role…',
 reset_player:'Resetting player…',
};
type Context={state:State;ready:boolean;player:Player|undefined;error:string;pending:boolean;pendingLabel:string;retry:()=>void;update:(fn:(s:State)=>State)=>void;customizeProfile:(name:string,avatar:string,featuredAchievements:string[],uid?:string|null)=>Promise<void>;begin:(game:GameId)=>Promise<string|null>;finish:(r:Omit<Result,'id'|'date'|'player'>,runId:string|null)=>Promise<void>;act:(input:CloudAction)=>Promise<void>;logout:()=>Promise<void>};
const Ctx=createContext<Context|null>(null);
const guestSoundKey='akhil-verse-sound';
export function VerseProvider({children}:{children:ReactNode}){
 const qc=useQueryClient(),router=useRouter(),call=useServerFn(verseAction);
 const [identity,setIdentity]=useState<string|null>(null),[hydrated,setHydrated]=useState(false),[guest,setGuest]=useState(initial),[error,setError]=useState('');
 const failed=useRef<CloudAction|null>(null),identityRef=useRef<string|null>(null),guestSoundTouched=useRef(false);
 useEffect(()=>{if(guestSoundTouched.current)return;try{const saved=window.localStorage.getItem(guestSoundKey);if(saved==='on'||saved==='off')setGuest(s=>({...s,settings:{...s.settings,sound:saved==='on'}}));}catch{/* storage unavailable */}},[]);
 useEffect(()=>{let active=true;const change=(id:string|null)=>{identityRef.current=id;setIdentity(id);setHydrated(true);};supabase.auth.getSession().then(({data,error:e})=>{if(active){if(e)setError('Unable to restore your sign-in.');change(data.session?.user.id??null);}});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(event!=='SIGNED_IN'&&event!=='SIGNED_OUT'&&event!=='USER_UPDATED')return;change(session?.user.id??null);qc.removeQueries({queryKey:['verse']});router.invalidate();});return()=>{active=false;subscription.unsubscribe();};},[qc,router]);
 const query=useQuery({queryKey:['verse',identity],enabled:hydrated,queryFn:async()=>{const {data,error:e}=await supabase.rpc('verse_snapshot');if(e)throw new Error('Unable to load your saved progress. Please retry.');return decodeSnapshot(data);},retry:1});
 const state=query.data??guest;
 const current=useRef(state);current.current=state;
 const mutation=useMutation({scope:{id:'verse-writes'},mutationFn:async(input:CloudAction)=>({raw:await call({data:input}),who:identityRef.current}),onSuccess:({raw,who},input)=>{if(who!==identityRef.current)return;if(input.action!=='start'){qc.setQueryData(['verse',who],decodeSnapshot(raw));}failed.current=null;setError('');},onError:(e,input)=>{failed.current=input;setError(e instanceof Error?e.message:'Unable to save. Please retry.');qc.invalidateQueries({queryKey:['verse',identity]});}});
 const player=state.players.find(p=>p.id===identity);
 const pendingLabel=mutation.isPending&&mutation.variables?pendingLabels[mutation.variables.action]:'Saving…';
 const update=(fn:(s:State)=>State)=>{const before=current.current,next=fn(before);if(!identity){if(next.settings.sound!==before.settings.sound){guestSoundTouched.current=true;try{window.localStorage.setItem(guestSoundKey,next.settings.sound?'on':'off');}catch{/* storage unavailable */}}setGuest({...next,players:[],session:null,results:[],daily:{},isAdmin:false,stats:null,platform:null,admin:before.admin});return;}
 let input:unknown;
 if(next.settings!==before.settings)input={action:'settings',payload:next.settings};
 else if(next.admin!==before.admin)input={action:'admin_config',payload:next.admin};
 else if(next.players!==before.players){const removed=before.players.find(p=>!next.players.some(n=>n.id===p.id));const edited=next.players.find(p=>p.id===identity);if(removed)input={action:'delete_player',payload:{id:removed.id}};else if(edited)input={action:'profile',payload:{name:edited.name,avatar:edited.avatar}};}
 else if(next.results!==before.results){const removed=before.results.find(r=>!next.results.some(n=>n.id===r.id));if(removed)input={action:'delete_result',payload:{id:removed.id}};}
 else if(next.daily!==before.daily)input={action:'reset_daily',payload:{}};
 if(input){let parsed:CloudAction;try{const rawInput=input as {action:string;payload:unknown};parsed=actionSchemaForClient(rawInput.action==='admin_config'?{action:'admin_config',payload:configSchema.parse(rawInput.payload)}:rawInput);}catch{setError('Please complete valid values before saving.');return;}current.current=next;qc.setQueryData(['verse',identity],next);mutation.mutate(parsed);}
 };
 async function begin(game:GameId){if(!identity)return null;const response=await mutation.mutateAsync({action:'start',payload:{game}});const value=response.raw as {runId?:string};if(!value.runId)throw new Error('Unable to start a saved session.');return value.runId;}
 async function finish(r:Omit<Result,'id'|'date'|'player'>,runId:string|null){if(!identity||!runId)return;await mutation.mutateAsync({action:'finish',payload:{runId,score:Math.max(0,Math.floor(r.score)),metric:Math.max(0,Math.floor(r.metric)),won:r.won,perfect:r.perfect}});await qc.invalidateQueries({queryKey:['public-leaderboard']});}
 async function customizeProfile(name:string,avatar:string,featuredAchievements:string[],uid?:string|null){if(!identity)throw new Error('Sign in to customize your public profile.');try{const raw=await customizeVerseProfile({data:{name,avatar,featuredAchievements,uid:uid??null}});const next=decodeSnapshot(raw);current.current=next;qc.setQueryData(['verse',identity],next);await Promise.all([qc.invalidateQueries({queryKey:['public-leaderboard']}),qc.invalidateQueries({queryKey:['public-player-profile',identity]})]);setError('');}catch(e){const message=e instanceof Error?e.message:'Unable to save your profile.';setError(message);throw e;}}
 async function act(input:CloudAction){if(!identity)return;await mutation.mutateAsync(actionSchemaForClient(input)).catch(()=>{});}
 async function logout(){await qc.cancelQueries();qc.clear();const {error:e}=await supabase.auth.signOut();if(e){setError('Unable to sign out. Please retry.');return;}let sound=initial.settings.sound;try{sound=window.localStorage.getItem(guestSoundKey)==='on';}catch{/* storage unavailable */}setGuest({...initial,settings:{...initial.settings,sound}});setError('');failed.current=null;await router.navigate({to:'/login',replace:true});}
 return <Ctx.Provider value={{state,ready:hydrated&&!query.isPending,player,error:error||(query.error?.message??''),pending:mutation.isPending,pendingLabel,retry:()=>{if(failed.current)mutation.mutate(failed.current);else query.refetch();},update,customizeProfile,begin,finish,act,logout}}>{children}</Ctx.Provider>;
}
function actionSchemaForClient(input:unknown){return actionSchema.parse(input);}
export function useVerse(){const c=useContext(Ctx);if(!c)throw new Error('Platform provider missing');return c;}
export {achievements};
