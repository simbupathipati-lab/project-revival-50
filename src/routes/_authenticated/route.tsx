import {createFileRoute, Outlet, redirect} from '@tanstack/react-router';
import {supabase} from '@/integrations/supabase/client';

// Signed-in pages. The session lives in the browser, so this gate runs client-side only;
// the database functions still check the caller on every read and write.
export const Route = createFileRoute('/_authenticated')({
  ssr: false,
  beforeLoad: async () => {
    const {data} = await supabase.auth.getUser();
    if (!data.user) throw redirect({to: '/login'});
  },
  component: () => <Outlet />,
});
