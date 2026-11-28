export default async function handler(req, res) {
  try {
    const baseUri = process.env.NEXT_PUBLIC_API_URL;
    if (!baseUri) {
      return res.status(500).json({ error: 'NEXT_PUBLIC_API_URL is not configured' });
    }
    const response = await fetch(`${baseUri}/app-releases/latest`);
    if (!response.ok) {
      return res.status(response.status).json({ error: 'Failed to fetch latest release' });
    }
    const data = await response.json();
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(200).json(data);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch latest release' });
  }
}
