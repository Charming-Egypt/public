// Edge Function: admin-delete-user
// Lets a SUPER ADMIN permanently delete an account (guest, partner, seller or staff). Needs the service-role key, so it can not run in the browser.
// Deploy:  supabase functions deploy admin-delete-user
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
  const { data: me } = await asCaller.auth.getUser();
  if (!me?.user) return json({ error: 'Unauthorized' }, 401);
  const { data: isAdmin } = await asCaller.rpc('is_super_admin');
  if (isAdmin !== true) return json({ error: 'Forbidden' }, 403);

  let body: { uid?: string };
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
  const uid = String(body.uid || '');
  if (!/^[0-9a-f-]{36}$/i.test(uid)) return json({ error: 'معرّف غير صالح' }, 400);
  if (uid === me.user.id) return json({ error: 'لا يمكن حذف حسابك الحالي' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: acc } = await admin.from('accounts').select('account_type').eq('id', uid).maybeSingle();
  if (!acc) return json({ error: 'الحساب غير موجود' }, 404);
  if (acc.account_type === 'admin') return json({ error: 'لا يمكن حذف حساب مسؤول' }, 400);

  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) {
    const linked = /foreign|violates|constraint|referenc/i.test(error.message || '');
    return json({ error: linked ? 'لا يمكن حذف الحساب لوجود سجلات مرتبطة به (حجوزات أو مدفوعات). يمكنك إيقافه بدلًا من ذلك.' : (error.message || 'تعذّر حذف الحساب') }, linked ? 409 : 400);
  }
  return json({ success: true });
});
