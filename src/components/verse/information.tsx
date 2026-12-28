import {Link} from '@tanstack/react-router';
import {ArrowUpRight, Mail} from 'lucide-react';
import {BRAND_NAME, CONTACT_EMAIL} from '@/lib/verse/data';
import {useVerse} from './store';

type PageKind='about'|'contact'|'privacy'|'terms';

function getDetails(brand:string):Record<PageKind,{kicker:string;title:string;description:string}> {
  return {
    about:{kicker:'ABOUT THE UNIVERSE',title:'About Us',description:`${brand} is a browser-based gaming universe built around original games, player progress, achievements and friendly competition.`},
    contact:{kicker:'GET IN TOUCH',title:'Contact Us',description:'For privacy questions, support requests or general inquiries, contact us by email.'},
    privacy:{kicker:'YOUR DATA, YOUR JOURNEY',title:'Privacy Policy',description:`This policy explains, in brief, how ${brand} uses information to provide its gaming experience.`},
    terms:{kicker:'PLAY FAIR',title:'Terms & Conditions',description:`These terms apply when you use the ${brand} website and its games.`},
  };
}

export function InformationPage({kind}:{kind:PageKind}) {
  const {state}=useVerse();
  const brand=state.admin.brand.trim()||BRAND_NAME;
  const page=getDetails(brand)[kind];
  return <div className="page-content information-page">
    <header className="page-title"><span className="section-kicker">{page.kicker}</span><h1>{page.title}</h1><p>{page.description}</p></header>
    {kind==='about'&&<section className="panel information-copy">
      <h2>Play. Progress. Compete.</h2>
      <p>{brand} brings six original browser games together with player profiles, XP progression, achievements and leaderboards. Jump into a game, build your player identity and explore at your own pace.</p>
      <p>Our goal is to make every session easy to start and rewarding to play, on mobile and desktop.</p>
      <Link to="/games" className="button">Explore the games<ArrowUpRight size={16}/></Link>
    </section>}
    {kind==='contact'&&<section className="panel information-copy">
      <h2>How can we help?</h2>
      <p>Use the official email address below for privacy questions, support requests and general inquiries.</p>
      <a className="information-email" href={`mailto:${CONTACT_EMAIL}`}><Mail size={19}/>{CONTACT_EMAIL}</a>
    </section>}
    {kind==='privacy'&&<section className="panel information-copy">
      <h2>Information used by the site</h2>
      <p>If you create an account, account and saved gameplay information are used to provide sign-in, player profiles, progress, achievements and leaderboard features. Public player profiles can show a player name, avatar, level, XP, achievements and game statistics.</p>
      <p>Authentication and saved account data are provided through the services integrated with this website. Do not include sensitive personal information in a public player name or other profile details.</p>
      <h2>Questions or privacy requests</h2>
      <p>For privacy questions or requests, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </section>}
    {kind==='terms'&&<section className="panel information-copy">
      <h2>Using the games</h2>
      <p>Use the site lawfully and respectfully. Do not attempt to disrupt the service, access accounts or data without permission, or interfere with fair play.</p>
      <p>Game scores and progress are provided for the site's gameplay and competition features. Browser-played scores are not cheat-verified, as noted on the site.</p>
      <h2>Support and questions</h2>
      <p>For questions about these terms or the service, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
    </section>}
  </div>;
}
