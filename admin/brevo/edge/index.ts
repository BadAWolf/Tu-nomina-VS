import { createBrevoWorker } from '../worker.mjs';
import { createBrevoEgress } from '../egress.mjs';

// Deploy outside the public GitHub Pages tree. Never paste real values here.
const env = (name: string): string => Deno.env.get(name) ?? '';
const brevoFetchImpl = createBrevoEgress({
  mode: env('BREVO_EGRESS_MODE') || 'direct',
  proxyUrl: env('BREVO_PROXY_URL'),
  username: env('BREVO_PROXY_USERNAME'),
  password: env('BREVO_PROXY_PASSWORD'),
}, { createHttpClient: options => Deno.createHttpClient(options) });
const handler = createBrevoWorker({
  apiKey: env('BREVO_API_KEY'),
  ownListId: Number(env('BREVO_OWN_LIST_ID')),
  partnerListId: Number(env('BREVO_PARTNER_LIST_ID')),
  supabaseUrl: env('SUPABASE_URL'),
  serviceRoleKey: env('SUPABASE_SERVICE_ROLE_KEY'),
  workerToken: env('BREVO_WORKER_TOKEN'),
  webhookToken: env('BREVO_WEBHOOK_TOKEN'),
}, { brevoFetchImpl,
  // Only these two allowlisted fields. No URLs, bodies, headers or raw exceptions.
  onBrevoHttpStatus: ({ status, operation }) => console.info(JSON.stringify({ status, operation })),
});

Deno.serve(handler);
