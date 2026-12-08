import { handleRelayClaim } from '../../server/handlers.js';

export default async function handler(
  req: { method?: string; body?: Parameters<typeof handleRelayClaim>[0] },
  res: { status: (c: number) => { json: (b: unknown) => void } }
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const out = await handleRelayClaim(req.body!);
  res.status(out.status).json(out.body);
}
