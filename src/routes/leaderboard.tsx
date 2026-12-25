import {createFileRoute} from '@tanstack/react-router';
import {LeaderboardPage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/leaderboard')({validateSearch:(s:Record<string,unknown>):{game?:string;q?:string;view?:string}=>({...(typeof s['view']==='string'?{view:s['view']}:{}),...(typeof s['game']==='string'?{game:s['game']}:{}),...(typeof s['q']==='string'?{q:s['q']}: {})}),head:()=>meta('Leaderboard','Top players and best scores across all six games.'),component:Page});
function Page(){const {game,q,view}=Route.useSearch();const navigate=Route.useNavigate();return <LeaderboardPage {...(game?{game}: {})} {...(q?{q}: {})} {...(view?{view}: {})} onFilter={(game:string,q:string,view:string)=>navigate({to:'.',search:{...(game&&game!=='all'?{game}:{}),...(q?{q}:{}),...(view&&view!=='scores'?{view}:{})}})}/>;}
