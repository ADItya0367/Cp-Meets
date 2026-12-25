import { api } from './api';
const STUN = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
// Asks the server for short-lived TURN credentials (nothing permanent is stored in the app). Falls back to STUN only.
export async function getIce(): Promise<{ iceServers: any[] }> {
  try { const r = await api('/ice'); return r.iceServers?.length ? r : STUN; } catch { return STUN; }
}
