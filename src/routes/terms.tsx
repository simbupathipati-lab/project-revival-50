import {createFileRoute} from '@tanstack/react-router';
import {InformationPage} from '@/components/verse/information';
import {meta} from '@/lib/verse/data';

export const Route=createFileRoute('/terms')({
  head:()=>meta('Terms & Conditions','Terms for using Akhil Verse games and services.'),
  component:()=> <InformationPage kind="terms"/>,
});
