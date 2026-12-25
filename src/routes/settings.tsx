import {createFileRoute} from '@tanstack/react-router';
import {SettingsPage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/settings')({head:()=>meta('Player settings','Customize audio, theme, controls and difficulty.'),component:()=> <SettingsPage/>});
