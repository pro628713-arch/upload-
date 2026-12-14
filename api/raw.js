import { randomInt } from 'node:crypto';
import { list, put } from '@vercel/blob';

const MAX_BYTES = 4 * 1024 * 1024;
const CODE_LENGTH = 6;
const CODE_ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ALLOWED_CONTENT_TYPES = new Set([
  'application/json',
  'application/octet-stream',
  'text/plain',
]);

export const config = {
  api: {
    bodyParser: false,
  },
};

function createCode() {
  return Array.from({ length: CODE_LENGTH }, () =>
    CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
  ).join('');
}

function getRawBaseUrl() {
  const hostname =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;

  if (hostname) {
    const url = new URL(hostname.startsWith('http') ? hostname : `https://${hostname}`);
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      url.protocol = 'http:';
    }
    return url.origin;
  }

  return 'http://localhost:3000';
}

async function readRequestBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) {
      const error = new Error('Content exceeds the 4 MiB limit');
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  if (size === 0 && req.body !== undefined && req.body !== null) {
    const parsedBody = Buffer.isBuffer(req.body)
      ? req.body
      : req.body instanceof Uint8Array
        ? Buffer.from(req.body)
        : typeof req.body === 'string'
          ? Buffer.from(req.body)
          : Buffer.from(JSON.stringify(req.body));
    if (parsedBody.length > MAX_BYTES) {
      const error = new Error('Content exceeds the 4 MiB limit');
      error.statusCode = 413;
      throw error;
    }
    return parsedBody;
  }

  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const code = req.query.code;
    if (typeof code !== 'string' || !/^[a-zA-Z]{6}$/.test(code)) {
      return res.status(400).json({ error: 'Invalid short URL code' });
    }

    try {
      const { blobs } = await list({ prefix: `raw/${code}`, limit: 10 });
      const blob = blobs.find((entry) => entry.pathname === `raw/${code}`);
      if (!blob) return res.status(404).json({ error: 'Content not found' });

      res.setHeader('Cache-Control', 'public, max-age=60');
      return res.redirect(307, blob.url);
    } catch (error) {
      console.error('Raw URL lookup failed:', error);
      return res.status(500).json({ error: 'Could not retrieve content' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const contentType = (req.headers['content-type'] || 'text/plain')
    .split(';', 1)[0]
    .trim()
    .toLowerCase();

  if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
    return res.status(415).json({
      error: 'Content-Type must be text/plain, application/json, or application/octet-stream',
    });
  }

  const declaredLength = Number(req.headers['content-length'] || 0);
  if (declaredLength > MAX_BYTES) {
    return res.status(413).json({ error: 'Content exceeds the 4 MiB limit' });
  }

  try {
    const body = await readRequestBody(req);
    if (body.length === 0) {
      return res.status(400).json({ error: 'Content cannot be empty' });
    }

    let code;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = createCode();
      const { blobs } = await list({ prefix: `raw/${candidate}`, limit: 1 });
      if (!blobs.some((entry) => entry.pathname === `raw/${candidate}`)) {
        code = candidate;
        break;
      }
    }

    if (!code) {
      return res.status(503).json({ error: 'Could not allocate a short URL; try again' });
    }

    const blob = await put(`raw/${code}`, body, {
      access: 'public',
      contentType,
      addRandomSuffix: false,
      allowOverwrite: false,
    });

    const rawUrl = `${getRawBaseUrl()}/r/${code}`;
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json({
      id: code,
      rawUrl,
      contentType,
      size: body.length,
    });
  } catch (error) {
    if (error.statusCode === 413) {
      return res.status(413).json({ error: 'Content exceeds the 4 MiB limit' });
    }

    console.error('Raw upload failed:', error);
    return res.status(500).json({ error: 'Could not store content' });
  }
}
