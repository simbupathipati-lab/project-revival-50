import {createFileRoute} from '@tanstack/react-router';
import {AchievementsPage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/achievements')({head:()=>meta('Achievements','Your trophy cabinet and personal milestones.'),component:()=> <AchievementsPage/>});
