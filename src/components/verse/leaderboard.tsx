import {Link} from '@tanstack/react-router';
import {ArrowRight, Crown, Medal, Search, Trophy} from 'lucide-react';
import {achievements,games,levelInfo} from '@/lib/verse/data';
import {type LeaderboardData,type LeaderboardPlayer} from '@/lib/verse/public.functions';
import {matchesPlayerQuery} from '@/lib/verse/uid';
import {useVerse} from './store';
import {PageTitle} from './sections';
import {useRankings} from './player-data';
import {UidBadge} from './uid-badge';

type View='global'|'weekly'|'mine'|'scores';
type Props={game?:string;q?:string;view?:string;period?:string;onFilter:(game:string,q:string,view:string,period:string)=>void};
type ScoreRow={id:string;uid?:string|null;rank:number;name:string;avatar:string;xp:number;score:number;game:string;date:string;badges:string[]};

function PlayerLink({entry,period,currentId,snapshotFallback}:{entry:LeaderboardPlayer;period:'global'|'weekly';currentId:string|null;snapshotFallback:boolean}){
 const level=levelInfo(entry.xp);
 return <Link to="/players/$playerId" params={{playerId:entry.id}} className={`ranking-player ${entry.id===currentId?'is-current':''}`}>
  <span className="ranking-place">#{entry.rank}</span><span className="ranking-avatar" aria-hidden="true">{entry.avatar}</span>
  <span className="ranking-identity"><span className="ranking-name-row"><strong>{entry.name}</strong><UidBadge uid={entry.uid} subtle/></span><small>{snapshotFallback?`Level ${level.level} · ${level.title} · game totals unavailable`: `Level ${level.level} · ${level.title} · ${entry.gamesPlayed} games · ${entry.wins} wins`}</small></span>
  <span className="ranking-xp">{(period==='global'?entry.xp:entry.weeklyXp).toLocaleString()}<small>{period==='global'?'Lifetime XP':'XP this week'}</small></span>
  <span className="ranking-achievements"><Medal size={15}/>{entry.achievementCount}</span>
 </Link>;
}

function RankingPanel({data,loading,error,period,currentId,q,snapshotFallback=false}:{data:(LeaderboardData&{snapshotFallback?:boolean})|undefined;loading:boolean;error:boolean;period:'global'|'weekly';currentId:string|null;q:string;snapshotFallback?:boolean}){
 if(loading)return <div className="ranking-loading" role="status" aria-label="Loading leaderboard">{Array.from({length:5},(_,i)=><i key={i}/>)}</div>;
 if(error)return <p role="alert" className="notice">{period==='weekly'?'Weekly rankings are unavailable until weekly XP tracking is enabled in the database.':'Rankings are temporarily unavailable. Sign in to view the players available in your saved game data.'}</p>;
 if(!data?.rows.length)return <div className="empty-state panel"><Trophy size={36}/><h2>Be the first on the board</h2><p>{period==='weekly'?'No weekly scores yet. Play a game to claim the #1 spot this week.':'No ranked players yet. Play a game to claim the #1 spot.'}</p><Link className="button" to="/games">Play a game<ArrowRight size={15}/></Link></div>;
 const rows=data.rows.filter(entry=>matchesPlayerQuery(q,{name:entry.name,uid:entry.uid}));
 if(!rows.length)return <div className="empty-state panel"><Trophy size={36}/><h2>No matching players</h2><p>Try a different player name or @uid.</p></div>;
 const podium=rows.slice(0,3),rest=rows.slice(3);
 return <>
  {snapshotFallback&&<p className="notice">Showing players from your saved profile snapshot. Global ranks use lifetime XP; detailed game totals and public profiles need the leaderboard database functions.</p>}
  <ol className="player-podium" aria-label="Top players">{podium.map((entry,i)=><li key={entry.id} className={`player-podium-card podium-${i+1}`}><span className="podium-crown">{i===0?<Crown size={20}/>:<Trophy size={18}/>}#{entry.rank}</span><Link to="/players/$playerId" params={{playerId:entry.id}} className="podium-player-link"><span className="podium-player-avatar">{entry.avatar}</span><strong>{entry.name}</strong><UidBadge uid={entry.uid} subtle/></Link><span className="podium-player-level">LEVEL {levelInfo(entry.xp).level}</span><b>{(period==='global'?entry.xp:entry.weeklyXp).toLocaleString()} XP</b><small>{snapshotFallback?`${entry.achievementCount} achievements · lifetime XP ranking`:`${entry.gamesPlayed} games · ${entry.wins} wins · ${entry.achievementCount} achievements`}</small></li>)}</ol>
  <div className="ranking-list" aria-label="Leaderboard rankings">{rest.map(entry=><PlayerLink key={entry.id} entry={entry} period={period} currentId={currentId} snapshotFallback={snapshotFallback}/>)}</div>
 </>;
}

export function LeaderboardPage({game='all',q='',view='global',period='global',onFilter}:Props){
 const {state,player,ready}=useVerse(),selected=(view==='weekly'||period==='weekly'?'weekly':view==='mine'?'mine':view==='scores'?'scores':'global') as View;
 const rankings=useRankings(player?.id??null,state.players,ready);
 const scores=new Map<string,ScoreRow>();
 state.results.filter(r=>game==='all'||r.game===game).forEach(r=>{
  if(r.player==='guest')return;
  const key=`${r.player}:${r.game}`,p=state.players.find(candidate=>candidate.id===r.player);
  const old=scores.get(key);
  if(!old||r.score>old.score)scores.set(key,{id:r.player,uid:p?.uid??null,rank:0,name:p?.name??'Player',avatar:p?.avatar??'🎮',xp:p?.xp??0,score:r.score,game:games.find(g=>g.id===r.game)?.name??r.game,date:r.date,badges:p?.unlocked??[]});
 });
 const scoreRows=[...scores.values()].sort((a,b)=>b.score-a.score).map((entry,index)=>({...entry,rank:index+1})).filter(entry=>matchesPlayerQuery(q,{name:entry.name,uid:entry.uid}));
 const globalData=rankings.global.data,weeklyData=rankings.weekly.data;
 const tabs:[string,View,string][]=[['Global rankings','global','global'],['Weekly rankings','weekly','weekly'],['My ranking','mine','mine'],['Best scores','scores','scores']];
 const filter=(nextView:View)=>onFilter(game,q,nextView,nextView==='weekly'?'weekly':'global');
 const previewError=selected==='global'?rankings.global.isError:selected==='weekly'?rankings.weekly.isError:false;
 const previewLoading=selected==='global'?rankings.global.isPending:selected==='weekly'?rankings.weekly.isPending:false;
 const selectedData=selected==='weekly'?weeklyData:globalData;
 const periodStart=weeklyData?.weekStartsAt?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(weeklyData.weekStartsAt)):null;
 const badges=(ids:string[])=>achievements.filter(a=>ids.includes(a.id)).map(a=>a.icon).join(' ')||'—';
 const onTabKeyDown=(e:React.KeyboardEvent<HTMLButtonElement>,idx:number)=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  const nextIdx=e.key==='Home'?0:e.key==='End'?tabs.length-1:(idx+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
  const nextTab=tabs[nextIdx];
  if(nextTab){filter(nextTab[1]);document.getElementById(`lb-tab-${nextTab[1]}`)?.focus();}
 };
 return <div className="page-content leaderboard-page">
  <PageTitle kicker="YOUR NAME. YOUR LEGACY." title="The hall of fame." description="Compete for all-time glory, climb this week's ranks, and see how you stack up."/>
  <div className="leaderboard-tabs" role="tablist" aria-label="Leaderboard type">{tabs.map(([label,key],idx)=><button type="button" id={`lb-tab-${key}`} role="tab" aria-selected={selected===key} aria-controls={`lb-panel-${key}`} tabIndex={selected===key?0:-1} className={selected===key?'active':''} key={key} onClick={()=>filter(key)} onKeyDown={e=>onTabKeyDown(e,idx)}>{label}</button>)}</div>
  <div id={`lb-panel-${selected}`} role="tabpanel" aria-labelledby={`lb-tab-${selected}`}>
  {selected==='mine'?<section className="my-ranking-grid" aria-label="Your rankings">
   {!player?<div className="empty-state panel"><Trophy/><h2>Sign in to see your position</h2><Link className="button" to="/login">Log in</Link></div>:<>
    {([['All-time',globalData,rankings.global.isPending,rankings.global.isError],['This week',weeklyData,rankings.weekly.isPending,rankings.weekly.isError]] as const).map(([label,data,loading,error])=><article className="my-ranking-card panel" key={label}><span className="section-kicker">{label.toUpperCase()}</span><strong>{loading?'…':error?'Unavailable':data?.currentPlayer?`#${data.currentPlayer.rank}`:'Unranked'}</strong><span>{label==='This week'?`${(data?.currentPlayer?.weeklyXp??0).toLocaleString()} weekly XP`:`${(data?.currentPlayer?.xp??player.xp).toLocaleString()} lifetime XP`}</span><Link to="/profile">View your profile<ArrowRight size={14}/></Link></article>)}
    </>}
  </section>:selected==='scores'?<>
   <div className="filter-row"><select aria-label="Leaderboard game" value={game} onChange={e=>onFilter(e.target.value,q,'scores','global')}><option value="all">All games</option>{games.map(g=><option value={g.id} key={g.id}>{g.name}</option>)}</select><label className="search-box"><Search size={16}/><input aria-label="Search players" value={q} onChange={e=>onFilter(game,e.target.value,'scores','global')} placeholder="Search name or @uid…"/></label></div>
   {scoreRows.length?<div className="panel table-wrap"><table><thead><tr><th>Rank</th><th>Player</th><th>Game</th><th>Best score</th><th>XP</th><th>Achievements</th></tr></thead><tbody>{scoreRows.map(entry=><tr key={`${entry.id}-${entry.game}`}><td>#{entry.rank}</td><td><Link to="/players/$playerId" params={{playerId:entry.id}} className="lb-score-player"><span>{entry.avatar} {entry.name}</span><UidBadge uid={entry.uid} subtle/></Link></td><td>{entry.game}</td><td>{entry.score.toLocaleString()}</td><td>{entry.xp.toLocaleString()}</td><td>{badges(entry.badges)}</td></tr>)}</tbody></table></div>:<div className="empty-state panel"><Trophy/><h2>{q?'No matching players':'Be the first on the board'}</h2>{!q&&<p>No scores submitted yet. Play a game to set the first high score.</p>}<Link to="/games" className="button">Play a game<ArrowRight size={15}/></Link></div>}
  </>:<>
   {selected==='weekly'&&<p className="ranking-period">{periodStart?`Current competition · week of ${periodStart} (UTC)`:'Current UTC weekly competition'}</p>}
   {player&&selectedData?.currentPlayer&&<div className="your-rank panel"><span className="your-rank-avatar">{player.avatar}</span><div><span className="section-kicker">YOUR POSITION</span><strong>#{selectedData.currentPlayer.rank}<small> · {selected==='weekly'?`${selectedData.currentPlayer.weeklyXp.toLocaleString()} XP this week`:`${selectedData.currentPlayer.xp.toLocaleString()} lifetime XP`}</small></strong></div><Link to="/players/$playerId" params={{playerId:player.id}} className="button small">My profile<ArrowRight size={14}/></Link></div>}
   <label className="search-box leaderboard-search"><Search size={16}/><input aria-label="Search ranked players" value={q} onChange={e=>onFilter(game,e.target.value,selected,selected==='weekly'?'weekly':'global')} placeholder="Search name or @uid…"/></label>
   <RankingPanel data={selectedData} loading={previewLoading} error={previewError} period={selected==='weekly'?'weekly':'global'} currentId={player?.id??null} q={q} snapshotFallback={selected==='global'&&Boolean(rankings.global.data?.snapshotFallback)}/>
  </>}
  </div>
 </div>;
}
