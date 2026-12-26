import { statusHandler } from '../../../lib/backend.js';
export const dynamic = 'force-dynamic';
export function GET(request) { return statusHandler(request); }