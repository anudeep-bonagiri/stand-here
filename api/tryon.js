// Vercel server route: /api/tryon. All logic is in server/route.mjs.
import { nodeHandler } from '../server/route.mjs';

export const config = { api: { bodyParser: false } };
export default nodeHandler;
