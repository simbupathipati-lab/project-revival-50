import {createFileRoute} from '@tanstack/react-router';
import {Home} from '@/components/verse/home';
import {meta} from '@/lib/verse/data';
import hero from '@/assets/hero.asset.json';
export const Route=createFileRoute('/')({head:()=>{const h=meta('Enter the game. Own the universe.','Explore six original games, daily challenges, achievements and a global leaderboard in AKHIL VERSE.');return {meta:[...h.meta,{property:'og:image',content:hero.url},{name:'twitter:image',content:hero.url}]};},component:Home});
