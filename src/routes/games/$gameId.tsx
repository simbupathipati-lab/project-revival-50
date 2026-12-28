import {createFileRoute} from '@tanstack/react-router';
import {GamePage} from '@/components/verse/game';
import {games,meta} from '@/lib/verse/data';
export const Route=createFileRoute('/games/$gameId')({head:({params})=>{const g=games.find(g=>g.id===params.gameId);const h=meta(g?.name??'Game not found',g?.detail??'Explore the Akhil Verse games.');return g?{meta:[...h.meta,{property:'og:image',content:g.image},{name:'twitter:image',content:g.image}]}:h;},component:Page});
function Page(){const {gameId}=Route.useParams();return <GamePage key={gameId} id={gameId}/>;}
