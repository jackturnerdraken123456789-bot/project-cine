import { getAllRatedMovieStats } from './db.ts';
import { getMovieDetailsUnified } from './movieService.ts';
import type { TmdbGenre } from './tmdb.ts';

/**
 * Rating-based "Top 10" per genre.
 *
 * Ratings in CineMatch come from CineMatch users (see communityRatings.ts), so the
 * ranking is built from the ratings table: every rated movie is looked up once (its
 * genres are cached), filtered to the requested genre and ranked by a weighted rating.
 *
 * Weighted rating = (n / (n + m)) * avg + (m / (n + m)) * C
 *   n = number of ratings, avg = movie average, C = mean of all movie averages, m = prior weight.
 * This keeps a single 5-star vote from outranking a movie that many users rated 4.8.
 * The raw average and the vote count are still what is displayed on the cards.
 */

const PRIOR_WEIGHT = 3;
const META_TTL_MS = 6 * 60 * 60 * 1000;
const FETCH_BATCH = 8;

export interface GenreMovieMeta {
  id: number;
  title: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  popularity: number;
  genre_ids: number[];
  genres: TmdbGenre[];
  source?: 'tmdb' | 'itunes' | 'archive';
  is_full_movie_playable?: boolean;
}

export interface TopRatedGenreMovie extends GenreMovieMeta {
  vote_average: number;
  vote_count: number;
  weightedScore: number;
}

const metaCache = new Map<number, { expiresAt: number; meta: GenreMovieMeta | null }>();

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

async function loadMeta(movieId: number): Promise<GenreMovieMeta | null> {
  const cached = metaCache.get(movieId);
  if (cached && cached.expiresAt > Date.now()) return cached.meta;

  try {
    const d = await getMovieDetailsUnified(movieId);
    const genres = Array.isArray(d.genres) ? d.genres : [];
    const meta: GenreMovieMeta = {
      id: d.id,
      title: d.title,
      overview: d.overview || '',
      poster_path: d.poster_path ?? null,
      backdrop_path: d.backdrop_path ?? null,
      release_date: d.release_date || '',
      popularity: d.popularity || 0,
      genre_ids: genres.map((g) => g.id),
      genres,
      source: (d as { source?: GenreMovieMeta['source'] }).source,
      is_full_movie_playable: (d as { is_full_movie_playable?: boolean }).is_full_movie_playable,
    };
    metaCache.set(movieId, { expiresAt: Date.now() + META_TTL_MS, meta });
    return meta;
  } catch {
    // Short negative cache so one dead id does not slow every request.
    metaCache.set(movieId, { expiresAt: Date.now() + 5 * 60 * 1000, meta: null });
    return null;
  }
}

async function loadMetas(ids: number[]): Promise<Map<number, GenreMovieMeta>> {
  const out = new Map<number, GenreMovieMeta>();
  for (let i = 0; i < ids.length; i += FETCH_BATCH) {
    const batch = ids.slice(i, i + FETCH_BATCH);
    const metas = await Promise.all(batch.map((id) => loadMeta(id)));
    metas.forEach((m, idx) => {
      if (m) out.set(batch[idx], m);
    });
  }
  return out;
}

export async function getTopRatedByGenre(
  genreId: number,
  limit = 10
): Promise<{ movies: TopRatedGenreMovie[]; totalRatedInGenre: number }> {
  const stats = getAllRatedMovieStats();
  if (stats.length === 0) return { movies: [], totalRatedInGenre: 0 };

  const globalMean = stats.reduce((sum, s) => sum + s.avg, 0) / stats.length;
  const metas = await loadMetas(stats.map((s) => s.movieId));

  const inGenre: TopRatedGenreMovie[] = [];
  for (const s of stats) {
    const meta = metas.get(s.movieId);
    if (!meta || !meta.genre_ids.includes(genreId)) continue;
    const weighted =
      (s.count / (s.count + PRIOR_WEIGHT)) * s.avg +
      (PRIOR_WEIGHT / (s.count + PRIOR_WEIGHT)) * globalMean;
    inGenre.push({
      ...meta,
      vote_average: round1(s.avg),
      vote_count: s.count,
      weightedScore: Number(weighted.toFixed(4)),
    });
  }

  inGenre.sort(
    (a, b) =>
      b.weightedScore - a.weightedScore ||
      b.vote_count - a.vote_count ||
      b.popularity - a.popularity
  );

  return { movies: inGenre.slice(0, limit), totalRatedInGenre: inGenre.length };
}
