"use client";
import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';

export function AgentScheduleCheck({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let checking = false;
    const check = async () => {
      if (checking || document.visibilityState !== 'visible') return;
      checking = true;
      try {
        const res = await fetch('/api/agent/due', { method: 'POST', cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (active && data.published > 0) router.refresh();
        }
        for (let i = 0; active && i < 6; i++) {
          const tick = await fetch('/api/agent/daily', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'tick'}), cache:'no-store' });
          if (!tick.ok) { window.dispatchEvent(new Event('milo-daily-updated')); break; }
          const result = await tick.json();
          if (!result.worked) break;
          const due = await fetch('/api/agent/due', {method:'POST',cache:'no-store'});
          if (due.ok && (await due.json()).published > 0 && active) router.refresh();
          window.dispatchEvent(new Event('milo-daily-updated'));
        }
      } catch { /* The page must remain usable if schedule checking fails. */ }
      finally { checking = false; }
    };
    void check();
    const onVisible = () => { void check(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('milo-daily-start', onVisible);
    const interval = window.setInterval(check, 60000);
    return () => { active = false; document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('milo-daily-start', onVisible); window.clearInterval(interval); };
  }, [enabled, pathname, router]);
  return null;
}
