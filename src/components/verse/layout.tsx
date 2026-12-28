import {Link, useRouterState} from '@tanstack/react-router';
import {Gamepad2, House, Trophy, Medal, UserRound, Settings, Shield, ArrowUpRight, Menu, X, LogOut, Orbit, Volume2, VolumeX} from 'lucide-react';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {useVerse} from './store';
import {BRAND_NAME, levelInfo} from '@/lib/verse/data';
import {UniverseBackground} from './universe/background';
import {usePointerFx, useInterfaceSound} from './universe/fx';
import './premium.css';
import './universe.css';

const nav = [
  {to: '/', label: 'Home', short: 'Home', icon: House},
  {to: '/games', label: 'Explore Games', short: 'Games', icon: Gamepad2},
  {to: '/challenges', label: 'Challenges', short: 'Missions', icon: Orbit},
  {to: '/leaderboard', label: 'Leaderboard', short: 'Ranks', icon: Trophy},
  {to: '/profile', label: 'My Profile', short: 'Profile', icon: UserRound},
] as const;
const dockNav = nav.filter(n => n.to !== '/challenges');
const isActive = (to: string, pathname: string) => to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

export function Brand({name = BRAND_NAME}: {name?: string}) {
  const [first, ...rest] = name.split(' ');
  return <Link to="/" className="brand"><span className="brand-symbol"><Gamepad2 size={22}/></span><span>{first}{rest.length ? <> <b>{rest.join(' ')}</b></> : null}<small>YOUR NEXT LEVEL STARTS HERE</small></span></Link>;
}

export function Layout({children}: {children: ReactNode}) {
  const {state, player, logout, ready, error, pending, pendingLabel, retry, update} = useVerse(), [open, setOpen] = useState(false);
  const brandName = state.admin.brand.trim() || BRAND_NAME;
  const pathname = useRouterState({select: s => s.location.pathname}), loading = useRouterState({select: s => s.status === 'pending'});
  const root = useRef<HTMLDivElement>(null), navRef = useRef<HTMLElement>(null), menuBtnRef = useRef<HTMLButtonElement>(null), mobileNavRef = useRef<HTMLElement>(null), [pill, setPill] = useState<{left: number; width: number} | null>(null);
  const inGame = pathname.startsWith('/games/'), settings = state.settings;
  usePointerFx(root, settings.animations);
  useInterfaceSound(settings.sound, settings.music && !inGame, settings.volume);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    mobileNavRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false); menuBtnRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const onMobileMenuKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const links = Array.from(mobileNavRef.current?.querySelectorAll<HTMLAnchorElement>('a') ?? []);
    if (!links.length) return;
    e.preventDefault();
    const cur = links.indexOf(document.activeElement as HTMLAnchorElement);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? links.length - 1 : (cur + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
    links[next]?.focus();
  };
  useEffect(() => {
    const measure = () => { const el = navRef.current?.querySelector<HTMLElement>('a.active'); setPill(el ? {left: el.offsetLeft, width: el.offsetWidth} : null); };
    measure(); window.addEventListener('resize', measure); void document.fonts?.ready.then(measure);
    return () => window.removeEventListener('resize', measure);
  }, [pathname]);
  const toggleSound = () => update(s => ({...s, settings: {...s.settings, sound: !s.settings.sound}}));
  return <div ref={root} className={`platform ${!settings.animations ? 'no-motion' : ''} theme-${settings.theme.toLowerCase()} ${settings.controls === 'Touch first' ? 'touch-first' : ''} ${inGame ? 'in-game' : ''}`} style={{'--brand-accent': state.admin.accent} as React.CSSProperties}>
    <UniverseBackground animate={settings.animations} theme={settings.theme} path={pathname} quiet={inGame}/>
    {loading && <div className="route-beam" role="progressbar" aria-label="Loading page"/>}
    <a href="#main" className="skip-link">Skip to content</a>
    <header className="topbar">
      <Brand name={brandName}/>
      <nav className="desktop-nav" aria-label="Primary" ref={navRef}>
        <span className="nav-pill" aria-hidden="true" style={pill ? {transform: `translateX(${pill.left}px)`, width: pill.width, opacity: 1} : {opacity: 0}}/>
        {nav.map(n => { const active = isActive(n.to, pathname); return <Link key={n.to} to={n.to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}><n.icon size={15}/>{n.label}</Link>; })}
      </nav>
      <div className="account-actions">
        <button className="icon-button" aria-pressed={settings.sound} aria-label={settings.sound ? 'Turn sound off' : 'Turn sound on'} title={settings.sound ? 'Sound on' : 'Sound off'} onClick={toggleSound}>{settings.sound ? <Volume2 size={17}/> : <VolumeX size={17}/>}</button>
        <Link to="/achievements" className="icon-button nav-extra" aria-label="Achievements" title="Achievements"><Medal size={17}/></Link>
        <Link to="/settings" className="icon-button nav-extra" aria-label="Settings" title="Settings"><Settings size={17}/></Link>
        {state.isAdmin && <Link to="/admin" className="icon-button nav-extra" aria-label="Administration" title="Administration"><Shield size={17}/></Link>}
        {player ? <><Link to="/profile" className="account-chip"><span>{player.avatar}</span><b>{player.name}</b><em>LV {levelInfo(player.xp).level}</em><i className="account-xp-progress" aria-hidden="true"><i style={{width:`${levelInfo(player.xp).into/levelInfo(player.xp).need*100}%`}}/></i></Link><button className="icon-button" aria-label="Log out" title="Log out" onClick={logout}><LogOut size={17}/></button></>
          : <><Link to="/login" className="login-link">Log in</Link><Link to="/register" className="button small">Join the Verse <ArrowUpRight size={15}/></Link></>}
        <button ref={menuBtnRef} className="mobile-menu icon-button" aria-expanded={open} aria-controls="mobile-nav-menu" aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen(!open)}>{open ? <X size={18}/> : <Menu size={18}/>}</button>
      </div>
    </header>
    {open && <nav id="mobile-nav-menu" ref={mobileNavRef} className="mobile-nav" aria-label="Menu" onKeyDown={onMobileMenuKeyDown}>
      {nav.map(n => { const active = isActive(n.to, pathname); return <Link key={n.to} to={n.to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined} onClick={() => setOpen(false)}><n.icon size={17}/>{n.label}</Link>; })}
      <Link to="/achievements" onClick={() => setOpen(false)}><Medal size={17}/>Achievements</Link>
      <Link to="/settings" onClick={() => setOpen(false)}><Settings size={17}/>Settings</Link>
      {state.isAdmin && <Link to="/admin" onClick={() => setOpen(false)}><Shield size={17}/>Administration</Link>}
      {!player && <><Link to="/login" onClick={() => setOpen(false)}><UserRound size={17}/>Log in</Link><Link to="/register" onClick={() => setOpen(false)}><ArrowUpRight size={17}/>Join the Verse</Link></>}
    </nav>}
    <nav className="dock" aria-label="Quick navigation">{dockNav.map(n => { const active = isActive(n.to, pathname); return <Link key={n.to} to={n.to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}><n.icon size={19}/><span>{n.to === '/leaderboard' ? 'Leaderboard' : n.to === '/profile' ? 'Profile' : n.short}</span></Link>; })}</nav>
    <main id="main" className="verse-main">
      {error && <div role="alert" className="notice">{error}<button className="text-link" onClick={retry}>Retry saving or loading</button></div>}
      {pending && <p role="status" className="notice saving-note">{pendingLabel}</p>}
      {ready && <span data-testid="platform-ready" className="sr-only">Platform ready</span>}
      {state.admin.maintenance && !['/admin', '/login', '/register', '/auth/callback'].includes(pathname)
        ? <div className="empty-state"><Shield size={44}/><h1>Taking a quick pit stop</h1><p>The Verse is in maintenance mode.</p><p>We will be back shortly. Your progress is safe.</p>{state.isAdmin && <Link to="/admin" className="button">Open administration</Link>}</div>
        : children}
      <footer><Brand name={brandName}/><div className="footer-links"><Link to="/about">About Us</Link><Link to="/contact">Contact Us</Link><Link to="/privacy">Privacy Policy</Link><Link to="/terms">Terms &amp; Conditions</Link><Link to="/challenges">Daily Challenges</Link><Link to="/achievements">Achievements</Link><Link to="/settings">Settings</Link>{state.isAdmin && <Link to="/admin">Administration</Link>}<span>© {new Date().getFullYear()} {brandName}</span></div><small>Signed-in progress is saved across devices · Browser-played scores are bounded but not cheat-verified.</small></footer>
    </main>
  </div>;
}
