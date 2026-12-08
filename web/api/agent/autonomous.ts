import { handleAutonomous } from '../../server/handlers.js';
import type { AutonomousRequestPayload } from '../../server/autonomous.js';

export default async function handler(
  req: { method?: string; body?: AutonomousRequestPayload },
  res: { status: (c: number) => { json: (b: unknown) => void } }
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const out = await handleAutonomous(req.body as AutonomousRequestPayload);
  res.status(out.status).json(out.body);
}
