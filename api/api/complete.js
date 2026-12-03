export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({error: 'Method not allowed'});
  const { paymentId, txid } = req.body;

  try {
    // 1. Maliza malipo kwa Pi
    const r = await fetch(`https://api.minepi.com/v2/payments/${paymentId}/complete`, {
      method: 'POST',
      headers: { 'Authorization': `Key ${process.env.PI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ txid })
    });
    const data = await r.json();
    if (!r.ok) return res.status(r.status).json(data);

    // 2. Chukua metadata (email + plan) kutoka Pi
    const payRes = await fetch(`https://api.minepi.com/v2/payments/${paymentId}`, {
      headers: { 'Authorization': `Key ${process.env.PI_API_KEY}` }
    });
    const payData = await payRes.json();
    const email = payData?.metadata?.email;
    const plan = payData?.metadata?.plan || 'weekly';

    // 3. Hesabu siku za Premium
    const daysMap = { daily: 1, weekly: 7, monthly: 30, yearly: 365 };
    const days = daysMap[plan] || 7;
    const premium_until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    // 4. Update Supabase profiles -> PREMIUM
    if (email && process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      await fetch(`${process.env.SUPABASE_URL}/rest/v1/profiles?email=eq.${encodeURIComponent(email)}`, {
        method: 'PATCH',
        headers: {
          'apikey': process.env.SUPABASE_SERVICE_ROLE_KEY,
          'Authorization': `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify({ is_premium: true, premium_until })
      });
    }

    return res.status(200).json(data);
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
