import {createFileRoute} from '@tanstack/react-router';
import {AuthPage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/register')({head:()=>meta('Join the Verse','Create a free player account to earn XP, badges and a place on the leaderboard.'),component:()=> <AuthPage register/>});
