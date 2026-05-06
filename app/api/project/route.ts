// argus/app/api/project/route.ts
// Proxies requests to the MG Apparel Project Dashboard API, injecting Basic Auth.
// Single-endpoint API — all methods route here; query params forwarded as-is.

import { NextRequest, NextResponse } from 'next/server';

const PROJECT_BASE =
  (process.env.PROJECT_API_BASE_URL ?? 'https://dashboard.mgapparel.com/api/erp_it_data.php').replace(/\/$/, '');

const PROJECT_USER = process.env.PROJECT_API_USER ?? 'erp@mgapparel.com';
const PROJECT_PASS = process.env.PROJECT_API_PASS ?? 'erp43654';

function basicAuth(): string {
  return 'Basic ' + Buffer.from(`${PROJECT_USER}:${PROJECT_PASS}`).toString('base64');
}

async function handler(req: NextRequest) {
  const searchParams = req.nextUrl.searchParams.toString();
  const url = `${PROJECT_BASE}${searchParams ? `?${searchParams}` : ''}`;

  console.log(`[Project Proxy] ${req.method} ${url}`);

  try {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': basicAuth(),
    };

    const fetchOptions: RequestInit = { method: req.method, headers };

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const body = await req.text();
      if (body) fetchOptions.body = body;
    }

    const upstreamRes = await fetch(url, fetchOptions);
    const text = await upstreamRes.text();

    console.log(`[Project Proxy] Response ${upstreamRes.status}: ${text.substring(0, 300)}`);

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }

    return NextResponse.json(json, {
      status: upstreamRes.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[Project Proxy] Fetch failed:', message);
    return NextResponse.json(
      { error: 'Proxy could not reach Project API.', detail: message },
      { status: 502 },
    );
  }
}

export const GET    = handler;
export const POST   = handler;
export const PUT    = handler;
export const PATCH  = handler;
export const DELETE = handler;