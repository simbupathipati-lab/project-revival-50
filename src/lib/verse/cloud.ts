import {z} from 'zod';
import {GLOBAL_MAX_METRIC,GLOBAL_MAX_SCORE} from './score-validation';
const game=z.enum(['gravity','detective','time','color','shadow','survivor']);
export const settingsSchema=z.object({sound:z.boolean(),music:z.boolean(),volume:z.number().int().min(0).max(100),animations:z.boolean(),difficulty:z.enum(['Easy','Medium','Hard','Expert']),theme:z.enum(['Midnight','Nebula']),controls:z.enum(['Keyboard + touch','Touch first'])});
export const adminSchema=z.object({brand:z.string().min(1).max(30),tagline:z.string().min(1).max(100),announcement:z.string().max(240),disabled:z.array(game).max(6),descriptions:z.record(game,z.string().max(1000)),reward:z.number().int().min(0).max(1000),maintenance:z.boolean(),accent:z.string().regex(/^#[0-9a-fA-F]{6}$/),badgeReward:z.number().int().min(0).max(1000),challenges:z.record(game,z.object({target:z.number().int().min(1).max(100),reward:z.number().int().min(0).max(1000)}))});
// Partial records allow configuring one game without requiring all six entries.
export const configSchema=adminSchema.extend({descriptions:z.partialRecord(game,z.string().max(1000)),challenges:z.partialRecord(game,z.object({target:z.number().int().min(1).max(100),reward:z.number().int().min(0).max(1000)}))});
export const actionSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('profile'),payload:z.object({name:z.string().trim().min(3).max(24),avatar:z.string().min(1).max(16)})}),
 z.object({action:z.literal('settings'),payload:settingsSchema.partial()}),
 z.object({action:z.literal('start'),payload:z.object({game})}),
 z.object({action:z.literal('finish'),payload:z.object({runId:z.uuid(),score:z.number().int().min(0).max(GLOBAL_MAX_SCORE),metric:z.number().int().min(0).max(GLOBAL_MAX_METRIC),won:z.boolean(),perfect:z.boolean()})}),
 z.object({action:z.literal('admin_config'),payload:configSchema.partial()}),
 z.object({action:z.literal('delete_player'),payload:z.object({id:z.uuid()})}),
 z.object({action:z.literal('delete_result'),payload:z.object({id:z.uuid()})}),
 z.object({action:z.literal('reset_daily'),payload:z.object({})}),
 z.object({action:z.literal('set_role'),payload:z.object({id:z.uuid(),admin:z.boolean()})}),
 z.object({action:z.literal('reset_player'),payload:z.object({id:z.uuid()})})
]);
export type CloudAction=z.infer<typeof actionSchema>;
export type Settings=z.infer<typeof settingsSchema>;
export type Admin={brand:string;tagline:string;announcement:string;disabled:string[];descriptions:Record<string,string>;reward:number;maintenance:boolean;accent:string;badgeReward:number;challenges:Record<string,{target:number;reward:number}>};
export type Player={id:string;uid?:string|null;name:string;avatar:string;xp:number;unlocked:string[];featuredAchievements:string[]};
export type Result={id:string;game:z.infer<typeof game>;score:number;won:boolean;perfect:boolean;metric:number;date:string;player:string};
export type State={players:Player[];session:string|null;results:Result[];settings:Settings;admin:Admin;daily:Record<string,{date:string;progress:number;claimed:boolean}>;logs:string[];isAdmin:boolean;stats:Stats|null;platform:Platform|null};
export type Stats={sessions:number;wins:number;best:number;streak:number;longest:number;rank:number;ranked:number};
export type Platform={players:number;sessions:number;sessionsToday:number;activeWeek:number;admins:string[];games:Record<string,{plays:number;wins:number;best:number;players:number}>};
export const initial:State={players:[],session:null,results:[],settings:{sound:false,music:false,volume:40,animations:true,difficulty:'Easy',theme:'Midnight',controls:'Keyboard + touch'},admin:{brand:'Akhil Verse',tagline:'ENTER THE GAME. OWN THE UNIVERSE.',announcement:'New weekly competition is live. Complete daily missions to earn bonus XP.',disabled:[],descriptions:{},reward:50,maintenance:false,accent:'#287BFF',badgeReward:50,challenges:{}},daily:{},logs:[],isAdmin:false,stats:null,platform:null};
const snapshotSchema=z.object({players:z.array(z.object({id:z.string(),uid:z.string().nullish(),name:z.string(),avatar:z.string(),xp:z.number(),unlocked:z.array(z.string()),featuredAchievements:z.array(z.string()).optional()})),session:z.string().nullable(),results:z.array(z.object({id:z.string(),game,score:z.number(),won:z.boolean(),perfect:z.boolean(),metric:z.number(),date:z.string(),player:z.string()})),settings:settingsSchema.partial(),admin:configSchema,daily:z.record(z.string(),z.object({date:z.string(),progress:z.number(),claimed:z.boolean()})),logs:z.array(z.string()),isAdmin:z.boolean(),stats:z.object({sessions:z.number(),wins:z.number(),best:z.number(),streak:z.number(),longest:z.number(),rank:z.number(),ranked:z.number()}).nullish(),platform:z.object({players:z.number(),sessions:z.number(),sessionsToday:z.number(),activeWeek:z.number(),admins:z.array(z.string()),games:z.record(z.string(),z.object({plays:z.number(),wins:z.number(),best:z.number(),players:z.number()}))}).nullish()});
export function decodeSnapshot(value:unknown):State{const s=snapshotSchema.parse(value);return {...s,players:s.players.map(p=>({...p,uid:p.uid??null,featuredAchievements:p.featuredAchievements??[]})),stats:s.stats??null,platform:s.platform??null,settings:settingsSchema.parse({...initial.settings,...s.settings}),admin:{...s.admin,descriptions:s.admin.descriptions as Record<string,string>,challenges:s.admin.challenges as Admin['challenges']}};}
