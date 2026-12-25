import {createFileRoute} from '@tanstack/react-router';
import {ProfilePage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/_authenticated/profile')({head:()=>meta('Player dashboard','Your level, XP, streak, badges, statistics and game history.'),component:()=> <ProfilePage/>});
