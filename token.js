import { handleUpload } from '@vercel/blob/client';

// Vercel Function: exchanges a browser request for a scoped Vercel Blob upload token.
// Connect a PUBLIC Vercel Blob store to this project and enable BLOB_READ_WRITE_TOKEN.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = req.body;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => ({
        addRandomSuffix: true,
        maximumSizeInBytes: 512 * 1024 * 1024,
      }),
    });

    return res.status(200).json(jsonResponse);
  } catch (error) {
    console.error('Vercel Blob token error:', error);
    return res.status(400).json({
      error: error instanceof Error ? error.message : 'Could not authorize upload',
    });
  }
}
