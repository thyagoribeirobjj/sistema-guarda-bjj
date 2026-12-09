// Lazy-loaded adaptation notes (data/adaptive.json), read only when the visitor picks an accessibility profile.
let data = null;
let loading = null;

export function loadAdaptive() {
  if (data) return Promise.resolve(data);
  loading ||= fetch('data/adaptive.json')
    .then((response) => {
      if (!response.ok) throw new Error(`data/adaptive.json: ${response.status}`);
      return response.json();
    })
    .then((loaded) => {
      data = loaded;
      return data;
    })
    .catch((error) => {
      loading = null;
      throw error;
    });
  return loading;
}

export function adaptationNote(id, profile) {
  if (!data || !profile) return null;
  const raw = data.techniques?.[id];
  const group = typeof raw === 'string' ? data.families?.[raw] : raw;
  const entry = group?.[profile];
  if (entry?.pt || entry?.en) return entry;
  return data.defaults?.[profile] || null;
}
