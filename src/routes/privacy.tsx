import {createFileRoute} from '@tanstack/react-router';
import {InformationPage} from '@/components/verse/information';
import {meta} from '@/lib/verse/data';

export const Route=createFileRoute('/privacy')({
  head:()=>meta('Privacy Policy','Privacy information and contact details for Akhil Verse.'),
  component:()=> <InformationPage kind="privacy"/>,
});
