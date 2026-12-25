import {createFileRoute} from '@tanstack/react-router';
import {managedOAuthRedirect} from '@/lib/verse/auth';

// Lovable hosting intercepts this path itself. External hosting runs this handler.
export const Route = createFileRoute('/~oauth/initiate')({
  server: {handlers: {GET: ({request}) => managedOAuthRedirect(request.url)}},
});