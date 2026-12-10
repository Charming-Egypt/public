// Edge Function: track-visit
// Public (no login): the sites call it when a page opens and every ~30 s while it is visible, so the super admin sees live visitors.
// It stores NO IP address: only the country from the CDN header (cf-ipcountry), site, page path, language, device class and referrer host.
//
// Deploy (dashboard: Edge Functions -> Deploy a new function -> name it "track-visit"), then turn OFF "Verify JWT" for this function.
// CLI:  supabase functions deploy track-visit --no-verify-jwt
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|preview|facebookexternalhit|whatsapp|telegram|curl|wget|python|axios|node-fetch/i;
const ok = () => new Response(null, { status: 204, headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });
  if (BOT.test(req.headers.get('user-agent') || '')) return ok();   // crawlers are not visitors
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return ok(); }
  const sid = String(b.sid || ''), site = String(b.site || '');
  if (!UUID.test(sid) || !['www', 'app'].includes(site)) return ok();
  const device = ['mobile', 'tablet', 'desktop'].includes(String(b.device)) ? String(b.device) : 'desktop';
  let ref = String(b.ref || '').slice(0, 120).toLowerCase().replace(/^www\./, '');
  if (!/^[a-z0-9.-]+$/.test(ref)) ref = '';
  // the CDN header when the platform forwards it, otherwise the country the site read from Cloudflare (/cdn-cgi/trace)
  let country = (req.headers.get('cf-ipcountry') || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(country) || country === 'XX' || country === 'T1') country = String(b.cc || '').toUpperCase();
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  await admin.rpc('track_visit', {
    p_sid: sid, p_site: site, p_country: /^[A-Z]{2}$/.test(country) && country !== 'XX' && country !== 'T1' ? country : null,
    p_path: String(b.path || '/').slice(0, 200), p_lang: String(b.lang || '').slice(0, 8), p_device: device, p_ref: ref,
  });
  return ok();
});
