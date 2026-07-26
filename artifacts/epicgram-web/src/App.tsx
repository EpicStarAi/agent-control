import { Route, Switch, Router as WouterRouter, Redirect, useLocation } from 'wouter';
import { useEffect, useState } from 'react';
import NotFound from '@/pages/not-found';
import OnlineDevBadge from '@/components/OnlineDevBadge';
import TelegramSessionAlertBanner from '@/components/TelegramSessionAlertBanner';
import DevSessionPanel from '@/components/DevSessionPanel';
import { Toaster } from '@/components/ui/sonner';
import { useTelegramSessionWatchdogEffect } from '@/hooks/useTelegramSessionWatchdog';
import Landing from '@/pages/Landing';
import Login from '@/pages/Login';
import Gate, { fetchSession } from '@/pages/Gate';
import Client from '@/pages/Client';
import Settings from '@/pages/Settings';
import Downloads from '@/pages/Downloads';
import Apps from '@/pages/Apps';
import Tma from '@/pages/Tma';
import Desktop from '@/pages/Desktop';
import Mobile from '@/pages/Mobile';
import ChannelOs from '@/pages/ChannelOs';
import Diagnostics from '@/pages/Diagnostics';

// Guards /client (and any future protected route) behind the referral gate.
// If EPIC_DEV_REFERRAL is not configured the api-server returns service_unavailable
// from /api/auth/session, which falls back to { authenticated: false } — the gate
// page then explains the situation clearly instead of silently failing.
function ProtectedClient() {
  const [, navigate]   = useLocation();
  const [status, setStatus] = useState<'checking' | 'ok' | 'denied'>('checking');

  useEffect(() => {
    fetchSession().then(s => {
      if (s.authenticated) { setStatus('ok'); }
      else { setStatus('denied'); navigate('/gate'); }
    });
  }, [navigate]);

  if (status === 'checking') {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#07060c', color: '#9fc0da', fontFamily: 'system-ui' }}>
        Проверка доступа…
      </div>
    );
  }
  if (status === 'denied') return null;
  return <Client />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Landing} />
      <Route path="/login" component={Login} />
      <Route path="/gate" component={Gate} />
      <Route path="/client" component={ProtectedClient} />
      <Route path="/workspace">{() => <Redirect to="/client" />}</Route>
      <Route path="/operator">{() => <Redirect to="/client" />}</Route>
      <Route path="/settings" component={Settings} />
      <Route path="/downloads" component={Downloads} />
      <Route path="/apps" component={Apps} />
      <Route path="/tma" component={Tma} />
      <Route path="/desktop" component={Desktop} />
      <Route path="/mobile" component={Mobile} />
      <Route path="/channel-os" component={ChannelOs} />
      <Route path="/diagnostics" component={Diagnostics} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  useTelegramSessionWatchdogEffect();
  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <TelegramSessionAlertBanner />
      <OnlineDevBadge />
      {import.meta.env.DEV && <DevSessionPanel />}
      <Router />
      <Toaster richColors position="top-right" />
    </WouterRouter>
  );
}

export default App;
