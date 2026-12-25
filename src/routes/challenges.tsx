import {createFileRoute} from '@tanstack/react-router';
import {ChallengesPage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/challenges')({head:()=>meta('Daily challenges','Complete objectives and earn daily XP rewards.'),component:()=> <ChallengesPage/>});
