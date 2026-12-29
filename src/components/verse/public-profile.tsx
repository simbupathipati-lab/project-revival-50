import {useQuery} from '@tanstack/react-query';
import {Link} from '@tanstack/react-router';
import {ArrowLeft,ArrowRight,Medal,Trophy,UserRound} from 'lucide-react';
import {achievements,achievementRarity,levelInfo} from '@/lib/verse/data';
import {publicPlayerProfile} from '@/lib/verse/public.functions';
import {PageSkeleton,PageTitle} from './sections';
import {UidBadge} from './uid-badge';

export function PublicProfilePage({playerId}:{playerId:string}){
 const query=useQuery({queryKey:['public-player-profile',playerId],queryFn:()=>publicPlayerProfile({data:{playerId}}),staleTime:60_000});
 if(query.isPending)return <PageSkeleton/>;
 if(query.isError)return <div className="page-content"><Link to="/leaderboard" className="text-link"><ArrowLeft size={15}/>Back to rankings</Link><div className="empty-state panel"><UserRound size={42}/><h1>Player profile unavailable</h1><p>This profile may not exist or is temporarily unavailable.</p><button className="button" onClick={()=>void query.refetch()}>Try again</button></div></div>;
 const profile=query.data,level=levelInfo(profile.xp),unlocked=achievements.filter(a=>profile.achievements[a.id]!==undefined),locked=achievements.filter(a=>profile.achievements[a.id]===undefined);
 return <div className="page-content public-profile-page">
  <Link to="/leaderboard" className="text-link back-link"><ArrowLeft size={15}/>Back to rankings</Link>
  <PageTitle kicker="PLAYER DOSSIER" title={`${profile.name}'s universe.`} description="A public view of this player's journey, achievements, and competitive standing."/>
  <section className="public-profile-hero panel">
   <span className="public-profile-avatar">{profile.avatar}</span><div className="public-profile-identity"><span className="section-kicker">LEVEL {level.level} · {level.title.toUpperCase()}</span><div className="profile-name-row"><h2>{profile.name}</h2><UidBadge uid={profile.uid} copyable/></div><p>{profile.xp.toLocaleString()} lifetime XP · {profile.weeklyXp.toLocaleString()} XP this week</p><div className="progress" role="progressbar" aria-label="XP progress" aria-valuemin={0} aria-valuemax={level.need} aria-valuenow={level.into}><i style={{width:`${level.into/level.need*100}%`}}/></div><small>{level.into} / {level.need} XP to level {level.level+1}</small></div>
   <div className="public-rank-badges"><span>GLOBAL RANK<strong>{profile.globalRank?`#${profile.globalRank}`:'—'}</strong></span><span>WEEKLY RANK<strong>{profile.weeklyRank?`#${profile.weeklyRank}`:'—'}</strong></span></div>
  </section>
  <div className="dash-tiles public-profile-stats">
   {[['LIFETIME XP',profile.xp.toLocaleString()],['WEEKLY XP',profile.weeklyXp.toLocaleString()],['GAMES PLAYED',profile.gamesPlayed.toLocaleString()],['VICTORIES',profile.wins.toLocaleString()],['WIN RATE',`${profile.gamesPlayed?Math.round(profile.wins/profile.gamesPlayed*100):0}%`],['ACHIEVEMENTS',`${profile.achievementCount}/${achievements.length}`]].map(([label,value])=><article className="panel" key={label}><Trophy size={18}/><strong>{value}</strong><span>{label}</span></article>)}
  </div>
  {profile.featuredAchievements.length>0&&<section className="featured-showcase"><div className="section-header"><div><span className="section-kicker">PLAYER PICKS</span><h2><Medal size={21}/>Featured achievements</h2></div></div><div className="featured-showcase-list">{profile.featuredAchievements.map(id=>{const badge=achievements.find(a=>a.id===id);return badge&&<article className={`panel featured-badge rarity-${achievementRarity(id).toLowerCase()}`} key={id}><span>{badge.icon}</span><div><strong>{badge.name}</strong><small>{badge.desc}</small></div></article>;})}</div></section>}
  <section className="achievement-showcase"><div className="section-header"><div><span className="section-kicker">PROOF OF THE GRIND</span><h2><Medal size={21}/>Achievement showcase</h2></div><span>{unlocked.length} / {achievements.length} unlocked</span></div><div className="achievement-grid">{achievements.map(a=>{const unlockedAt=profile.achievements[a.id],rarity=achievementRarity(a.id);return <article key={a.id} className={`panel achievement ${unlockedAt!==undefined?'unlocked':'locked'} rarity-${rarity.toLowerCase()}`}><span className="achievement-icon">{a.icon}</span><span className="achievement-rarity">{rarity}</span><h3>{a.name}</h3><p>{a.desc}</p><span className="local-tag">{unlockedAt===undefined?'LOCKED':unlockedAt?`UNLOCKED · ${new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(unlockedAt))}`:'UNLOCKED'}</span></article>;})}</div></section>
  {locked.length>0&&<p className="profile-privacy-note">Private account details are never shown here. <Link to="/register">Start your own journey<ArrowRight size={14}/></Link></p>}
 </div>;
}
