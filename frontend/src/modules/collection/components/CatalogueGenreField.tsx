const genres = [
  'Blues', 'Classique', 'Country', 'Disco', 'Électronique', 'Folk', 'Funk', 'Hip-hop', 'Jazz',
  'Latin', 'Metal', 'Musique de film', 'Musique du monde', 'Pop', 'Punk', 'Reggae', 'Rock', 'Soul / R&B',
];

export function CatalogueGenreField({ value, onChange }: { value: string; onChange: (genre: string) => void }) {
  return (
    <label className="block text-sm text-slate-200">Genre musical
      <select value={value} onChange={event => onChange(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-white">
        <option value="">Non renseigné</option>
        {value && !genres.includes(value) && <option value={value}>{value}</option>}
        {genres.map(genre => <option key={genre}>{genre}</option>)}
      </select>
    </label>
  );
}
