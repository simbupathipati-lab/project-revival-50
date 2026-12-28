import {createFileRoute} from '@tanstack/react-router';
import {Home} from '@/components/verse/home';
import {meta} from '@/lib/verse/data';
const hero={url:'/artwork/akhil-portal.webp'};
export const Route=createFileRoute('/')({head:()=>{const h=meta('Enter the game. Own the universe.','Explore six original games, daily challenges, achievements and a global leaderboard in Akhil Verse.');return {meta:[...h.meta,{property:'og:image',content:hero.url},{name:'twitter:image',content:hero.url}]};},component:Home});
