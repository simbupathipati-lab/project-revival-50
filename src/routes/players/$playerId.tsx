import {createFileRoute} from '@tanstack/react-router';
import {PublicProfilePage} from '@/components/verse/public-profile';
import {meta} from '@/lib/verse/data';

export const Route=createFileRoute('/players/$playerId')({
 head:()=>meta('Player profile','Public player identity, achievements, XP progression, and rankings.'),
 component:()=> <PublicProfilePage playerId={Route.useParams().playerId}/>,
});
