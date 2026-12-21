import { useEffect, useState } from 'react';
import { Shell, Mast } from '../components/Shell';
import { publicKey, supabase } from '../lib/supabase';

type ProfileState = { status: string; player_name?: string | null };
type PlayerCandidate = { player_id: string; display_name: string };
const hbnfUrl = 'https://phcpbvuqibyarpfrftgx.supabase.co';
const hbnfKey = 'sb_publishable_jc_iBS62kG9OeUNVJalpZQ_-BR9ikSC';
const claimUrl = 'https://phcpbvuqibyarpfrftgx.supabase.co/functions/v1/arcade-account-claim-review';

export function PlayerAccountPage() {
  const [session, setSession] = useState<any>(null);
  const [profile, setProfile] = useState<ProfileState | null>(null);
  const [name, setName] = useState('');
  const [players, setPlayers] = useState<PlayerCandidate[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => { if (active) setSession(data.session); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => { setSession(next); });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);
  const request = async (body: Record<string, unknown>) => {
    if (!session?.access_token) throw new Error('Sign in to continue.');
    const response = await fetch(claimUrl, { method: 'POST', headers: { apikey: publicKey, authorization: `Bearer ${session.access_token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load your player profile.');
    return result;
  };
  const load = async () => {
    setError('');
    try {
      const result = await request({ action: 'status' }); setProfile(result);
      if (result.status !== 'unclaimed') return;
      const res = await fetch(`${hbnfUrl}/rest/v1/rpc/arcade_account_claim_candidates_v1`, { method: 'POST', headers: { apikey: hbnfKey, authorization: `Bearer ${hbnfKey}`, 'content-type': 'application/json' }, body: '{}' });
      if (!res.ok) throw new Error('Player list is unavailable.');
      const rows: PlayerCandidate[] = await res.json(); setPlayers(rows); setName(rows[0]?.player_id || '');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load your player profile.'); }
  };
  useEffect(() => { if (session) void load(); }, [session]);
  const signIn = async () => {
    setBusy(true); setError('');
    const { error: authError } = await supabase.auth.signInWithOAuth({ provider: 'custom:hbnf-player', options: { redirectTo: `${location.origin}/account` } });
    if (authError) { setError(authError.message); setBusy(false); }
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const match = players.find(row => row.player_id === name);
      if (!match) throw new Error('Choose a name from the player list.');
      await request({ action: 'submit', player_id: match.player_id }); await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not submit the request.'); }
    finally { setBusy(false); }
  };
  return <Shell mast={<Mast title="Player profile" meta="One account for Local Roots and HB Night Flyers" />}><main className="content narrow">
    {!session ? <section className="panel"><h2>Sign in once</h2><p>Use your shared player account to connect your existing player record.</p><button disabled={busy} onClick={() => void signIn()}>{busy ? 'Opening sign in…' : 'Sign in with player account'}</button></section> : <section className="panel"><h2>Edit profile</h2>
      {profile && profile.status !== 'unclaimed' ? <p role="status">{profile.status === 'approved' ? `Linked to ${profile.player_name || 'your player record'}.` : profile.status === 'pending' ? 'Your player link is waiting for review.' : 'Your player link needs review again.'}</p> : <form onSubmit={submit}><label htmlFor="player-name">Choose your current player name</label><select id="player-name" value={name} onChange={e => setName(e.target.value)} required><option value="">Choose your name</option>{players.map(player => <option key={player.player_id} value={player.player_id}>{player.display_name}</option>)}</select><p>We’ll ask an administrator to confirm the historical player record before linking it.</p><button disabled={busy}>{busy ? 'Submitting…' : 'Request player link'}</button></form>}
      <button type="button" className="secondary" onClick={() => void supabase.auth.signOut()}>Sign out</button>
    </section>}
    {error ? <p className="notice error" role="alert">{error}</p> : null}
  </main></Shell>;
}
