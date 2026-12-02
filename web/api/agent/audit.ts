import { handleAudit } from '../../server/handlers';
import type { AuditRequestPayload } from '../../server/auditor';

export default async function handler(
  req: { method?: string; body?: AuditRequestPayload },
  res: { status: (c: number) => { json: (b: unknown) => void } }
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const out = await handleAudit(req.body as AuditRequestPayload);
  res.status(out.status).json(out.body);
}
