// Finds a food photo on Pexels. Optional: without PEXELS_API_KEY, recipes get an illustrated cover.

async function search(query, key) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=6&orientation=landscape`;
  const response = await fetch(url, {
    headers: { Authorization: key },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Pexels responded ${response.status}`);
  const data = await response.json();
  return Array.isArray(data.photos) ? data.photos : [];
}

export async function findPhoto(...queries) {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return null;
  for (const q of queries.filter(Boolean)) {
    try {
      const photos = await search(`${q} food`, key);
      const photo = photos[0];
      if (photo?.src?.original) {
        return {
          image: photo.src.original,
          imageColor: photo.avg_color || '',
          imageCredit: { name: photo.photographer || 'Pexels', url: photo.url || 'https://www.pexels.com' },
        };
      }
    } catch (error) {
      console.error('Photo search failed:', error.message);
      return null;
    }
  }
  return null;
}
