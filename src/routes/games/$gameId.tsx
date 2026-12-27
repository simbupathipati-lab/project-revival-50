import {createFileRoute} from '@tanstack/react-router';
import {GamePage} from '@/components/verse/game';
import {games,meta} from '@/lib/verse/data';
export const Route=createFileRoute('/games/$gameId')({head:({params})=>{const g=games.find(g=>g.id===params.gameId);return meta(g?.name??'Game not found',g?.detail??'Explore the Akhil Verse games.');},component:Page});
function Page(){const {gameId}=Route.useParams();return <GamePage key={gameId} id={gameId}/>;}
