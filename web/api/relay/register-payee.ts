import { handleRelayRegisterPayee } from '../../server/handlers.js';

export default async function handler(
  req: { method?: string; body?: Parameters<typeof handleRelayRegisterPayee>[0] },
  res: { status: (c: number) => { json: (b: unknown) => void } }
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const out = await handleRelayRegisterPayee(req.body!);
  res.status(out.status).json(out.body);
}
