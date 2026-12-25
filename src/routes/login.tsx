import {createFileRoute} from '@tanstack/react-router';
import {AuthPage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/login')({head:()=>meta('Log in','Log in to save your scores, XP and badges across devices.'),component:()=> <AuthPage/>});
