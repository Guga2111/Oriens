/**
 * Credits of the sources on every Lazer page. The TMDB notice is required by its terms, and the mark stays less
 * prominent than the Oriens brand.
 */
export function EntertainmentAttribution() {
  return (
    <footer aria-label="Atribuição das fontes"
      className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-4 text-xs leading-normal text-muted-foreground">
      <span className="inline-flex items-center gap-2">
        <span role="img" aria-label="Logo do TMDB" className="h-3.5 rounded-[3px] bg-muted px-1.5 text-[0.5625rem] font-bold leading-[0.875rem]">
          TMDB
        </span>
        Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB.
      </span>
      <span>Jogos: dados do IGDB.</span>
      <span>Recorte de animes: anime-lists.</span>
      <span>Livros: powered by Google.</span>
      <span>Onde assistir: JustWatch</span>
    </footer>
  );
}
