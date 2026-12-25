import {createFileRoute} from '@tanstack/react-router';
import {GamesPage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/games/')({validateSearch:(s:Record<string,unknown>):{category?:string;q?:string}=>({...(typeof s['category']==='string'?{category:s['category']}:{}),...(typeof s['q']==='string'?{q:s['q']}: {})}),head:()=>meta('Explore games','Choose from six playable arcade, mystery, strategy and puzzle games.'),component:Page});
function Page(){const {category,q}=Route.useSearch();const navigate=Route.useNavigate();return <GamesPage {...(category?{category}: {})} {...(q?{q}: {})} onFilter={(category,q)=>navigate({to:'.',search:{category,q}})}/>;}
