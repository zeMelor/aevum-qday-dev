import { handleHealth } from '../server/handlers.js';

export default async function handler(_req: unknown, res: { status: (c: number) => { json: (b: unknown) => void } }) {
  const out = await handleHealth();
  res.status(out.status).json(out.body);
}
