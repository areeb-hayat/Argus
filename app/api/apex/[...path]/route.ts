// argus/app/api/apex/[...path]/route.ts

import { NextRequest, NextResponse } from 'next/server';

const APEX_BASE = process.env.APEX_BASE_URL ?? process.env.NEXT_PUBLIC_APEX_BASE_URL ?? '';

const BINARY_CONTENT_TYPES = [
  'application/octet-stream',
  'application/pdf',
  'application/vnd.',
  'application/msword',
  'application/zip',
  'image/',
  'audio/',
  'video/',
];

function isBinary(contentType: string | null): boolean {
  if (!contentType) return false;
  return BINARY_CONTENT_TYPES.some(t => contentType.includes(t));
}

async function handler(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;

  if (!APEX_BASE) {
    return NextResponse.json(
      { error: 'APEX_BASE_URL is not configured on the server.' },
      { status: 500 }
    );
  }

  const pathString = path.join('/');
  const searchParams = req.nextUrl.searchParams.toString();
  const apexUrl = `${APEX_BASE}/${pathString}${searchParams ? `?${searchParams}` : ''}`;

  console.log(`[APEX Proxy] ${req.method} ${apexUrl}`);

  try {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Accept': '*/*',
    };

    const fetchOptions: RequestInit = {
      method: req.method,
      headers,
    };

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const body = await req.text();
      if (body) fetchOptions.body = body;
    }

    const apexRes = await fetch(apexUrl, fetchOptions);
    const contentType = apexRes.headers.get('content-type') ?? '';

    console.log(`[APEX Proxy] Response ${apexRes.status}: content-type=${contentType}`);

    // ── Binary / file download — stream raw bytes straight through ──────────
    if (isBinary(contentType)) {
      const blob = await apexRes.arrayBuffer();

      const responseHeaders = new Headers();
      responseHeaders.set('content-type', contentType);
      responseHeaders.set('cache-control', 'no-store');

      // Forward Content-Disposition so the browser triggers a download
      const disposition = apexRes.headers.get('content-disposition');
      if (disposition) {
        responseHeaders.set('content-disposition', disposition);
      } else {
        // Fallback: force download with a generic filename
        responseHeaders.set('content-disposition', 'attachment; filename="download"');
      }

      const contentLength = apexRes.headers.get('content-length');
      if (contentLength) responseHeaders.set('content-length', contentLength);

      return new Response(blob, {
        status: apexRes.status,
        headers: responseHeaders,
      });
    }

    // ── JSON / text — existing behaviour ────────────────────────────────────
    const responseText = await apexRes.text();
    console.log(`[APEX Proxy] Body: ${responseText.substring(0, 200)}`);

    let responseBody: unknown;
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      responseBody = { raw: responseText };
    }

    return NextResponse.json(responseBody, {
      status: apexRes.status,
      headers: { 'Cache-Control': 'no-store' },
    });

  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[APEX Proxy] Fetch failed:', message);
    return NextResponse.json(
      { error: 'Proxy could not reach APEX.', detail: message, apex_url: apexUrl },
      { status: 502 }
    );
  }
}

export const GET    = handler;
export const POST   = handler;
export const PUT    = handler;
export const PATCH  = handler;
export const DELETE = handler;