import { workflowHandler } from '../../../lib/backend.js';
export const dynamic = 'force-dynamic';
export function POST(request) { return workflowHandler(request); }