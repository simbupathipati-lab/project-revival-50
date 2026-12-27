import {createFileRoute} from '@tanstack/react-router';
import {InformationPage} from '@/components/verse/information';
import {meta} from '@/lib/verse/data';

export const Route=createFileRoute('/contact')({
  head:()=>meta('Contact Us','Contact Akhil Verse for privacy questions, support requests and general inquiries.'),
  component:()=> <InformationPage kind="contact"/>,
});
