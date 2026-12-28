import {createFileRoute} from '@tanstack/react-router';
import {AdminPage} from '@/components/verse/sections';
import {meta} from '@/lib/verse/data';
export const Route=createFileRoute('/_authenticated/admin')({
  head:()=>({
    meta:[
      ...meta('Administration','Manage games, players, announcements, challenges and scores.').meta,
      {name:'robots',content:'noindex, nofollow, noarchive'},
      {name:'referrer',content:'no-referrer'},
    ],
  }),
  component:()=> <AdminPage/>,
});
