import {createFileRoute} from '@tanstack/react-router';
import {InformationPage} from '@/components/verse/information';
import {meta} from '@/lib/verse/data';

export const Route=createFileRoute('/about')({
  head:()=>meta('About Us','Learn about Akhil Verse, a browser-based gaming universe.'),
  component:()=> <InformationPage kind="about"/>,
});
