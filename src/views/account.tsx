import { Cloud, CloudOff, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { accountError, loadCloud, useAccount } from '../account';
import { CAN_SIGN_IN } from '../firebase-config';
import { toHM } from '../lib/dates';
import { clockLong, minutes } from '../lib/words';
import { toast, useStore } from '../store';

/** The sign-in button with its own busy and error states. */
export function SignIn({ label, onDone, className = 'btn main sm' }: { label: string; onDone: (found: boolean) => void; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { loadCloud().catch(() => {}); }, []);
  const enter = async () => {
    setBusy(true);
    setError(null);
    try {
      onDone((await (await loadCloud()).signIn()).found);
    } catch (e) {
      setError(accountError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <button type="button" className={className} disabled={busy} onClick={() => void enter()}><Cloud aria-hidden />{busy ? 'عم نفوت…' : label}</button>
      {error && <p className="bad s" role="alert">{error}</p>}
    </>
  );
}

function ago(at: number, now: number) {
  const m = Math.floor((now - at) / 60_000);
  return m < 1 ? 'هلق' : m < 60 ? `قبل ${minutes(m)}` : `الساعة ${clockLong(toHM(new Date(at)))}`;
}

function Status() {
  const { sync, problem, syncedAt } = useAccount();
  const [now, setNow] = useState(Date.now);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, [syncedAt]);
  if (sync === 'error') return <p className="bad s">{problem}</p>;
  if (sync === 'offline') return <p className="sync-line s"><CloudOff aria-hidden />ما في إنترنت. كمّل عادي، وبيتزامن لحاله لما يرجع.</p>;
  if (sync === 'busy' && !syncedAt) return <p className="sync-line s"><Cloud aria-hidden />عم يتزامن…</p>;
  return syncedAt && <p className="sync-line s"><Cloud aria-hidden />كل شي محفوظ بحسابك، آخر مزامنة {ago(syncedAt, now)}.</p>;
}

export function AccountSection() {
  const owner = useStore((s) => s.owner);
  const { ready, user, sync } = useAccount();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const leave = async () => {
    try {
      await (await loadCloud()).signOut();
      toast('طلعت من حسابك. بياناتك محفوظة فيه.');
    } catch (e) {
      setError(accountError(e));
      setLeaving(false);
    }
  };
  if (!CAN_SIGN_IN) return <section><h2 className="h2">موبايلك ولابتوبك سوا</h2><p className="b dim">المزامنة بحساب Google بتشتغل من الموقع المنشور ومن تطبيق الموبايل، مو من هالنسخة المحلية.</p></section>;
  if (!owner || (ready && !user)) return (
    <section>
      <h2 className="h2">موبايلك ولابتوبك سوا</h2>
      <p className="b dim">{owner ? 'وقفت المزامنة لأنك طلعت من Google. يلي عم تكتبه محفوظ هون، وبيطلع لحسابك أول ما تفوت.' : 'فوت بحساب Google على كل جهاز، ويلي بتكتبه هون بتلاقيه هنيك. يلي عندك هلق بيضل، وبينضاف للحساب.'}</p>
      <SignIn label={owner ? 'فوت مرة تانية' : 'فوت بحساب Google'} onDone={(found) => toast(found ? 'رجعت أدويتك من حسابك' : 'صارت أدويتك محفوظة بحسابك')} />
    </section>
  );
  return (
    <section>
      <h2 className="h2">حسابك</h2>
      <div aria-live="polite">{user && <p dir="ltr" className="email t">{user.email}</p>}<Status /></div>
      {error && <p className="bad s" role="alert">{error}</p>}
      {leaving ? (
        <div className="sure"><p>بيفضى التطبيق على هالجهاز، وبتضل أدويتك بحسابك وعلى أجهزتك التانية.</p>
          <div className="row wrap"><button type="button" className="btn danger sm" onClick={() => void leave()}>اطلع</button><button type="button" className="btn soft sm" onClick={() => setLeaving(false)}>لا، خليني</button></div>
        </div>
      ) : (
        <div className="row wrap">
          <button type="button" className="btn soft sm" disabled={sync === 'busy' || !user} onClick={() => { setError(null); void loadCloud().then((c) => c.sync()).catch(() => {}); }}><RefreshCw aria-hidden />زامن هلق</button>
          <button type="button" className="btn soft sm" disabled={!user} onClick={() => setLeaving(true)}>اطلع من الحساب</button>
        </div>
      )}
    </section>
  );
}

/** A small mark on the settings tab when saving to the account needs the person. */
export function SyncMark() {
  const owner = useStore((s) => s.owner);
  const stuck = useAccount((a) => a.sync === 'error' || (a.ready && !a.user));
  return owner && stuck ? <i className="sync-mark" role="img" aria-label="المزامنة واقفة" /> : null;
}
