import { getCommunityRatingStats } from './db.ts';

/**
 * Ratings shown in CineMatch come from CineMatch users, not from TMDB or any
 * other catalog. We reuse the existing `vote_average` / `vote_count` fields so
 * the rest of the app (cards, modal, recommender) needs no new plumbing:
 *
 *   vote_average -> average of user scores on the 0.5-5 star scale (0 when unrated)
 *   vote_count   -> number of CineMatch users who rated the movie
 */
interface RatedMovie {
  id: number;
  vote_average: number;
  vote_count: number;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function applyCommunityRatings<T extends RatedMovie>(movies: T[]): T[] {
  if (movies.length === 0) return movies;
  const stats = getCommunityRatingStats(movies.map((m) => m.id));
  return movies.map((m) => {
    const stat = stats.get(m.id);
    return {
      ...m,
      vote_average: stat ? round1(stat.avg) : 0,
      vote_count: stat ? stat.count : 0,
    };
  });
}

export function applyCommunityRatingsToPage<P extends { results: RatedMovie[] }>(page: P): P {
  return { ...page, results: applyCommunityRatings(page.results) };
}

export function applyCommunityRatingsToDetail<
  D extends RatedMovie & { similar?: { results: RatedMovie[] } }
>(detail: D): D {
  const [self] = applyCommunityRatings([detail]);
  const out: D = { ...detail, vote_average: self.vote_average, vote_count: self.vote_count };
  if (detail.similar?.results) {
    out.similar = applyCommunityRatingsToPage(detail.similar) as D['similar'];
  }
  return out;
}
