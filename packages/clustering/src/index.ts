export type ClusterArticle = {
  id: string;
  publishedAt: Date;
  embedding: number[];
};

export type ArticleCluster = {
  id: string;
  articleIds: string[];
  similarities: Record<string, number>;
  firstSeenAt: Date;
  lastUpdatedAt: Date;
};

export type ClusteringOptions = {
  now?: Date;
  windowHours?: number;
  similarityThreshold?: number;
};

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return -1;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return -1;
  return dot / Math.sqrt(normA * normB);
}

/**
 * Deterministically groups recent articles by embedding similarity. Cluster
 * IDs are derived from the first article, so rerunning the same input does
 * not create new memberships.
 */
export function clusterArticles(
  input: ClusterArticle[],
  options: ClusteringOptions = {},
): ArticleCluster[] {
  const embeddings = new Map(input.map((article) => [article.id, article.embedding]));
  return clusterArticlesBySimilarity(
    input,
    (a, b) => cosineSimilarity(embeddings.get(a) ?? [], embeddings.get(b) ?? []),
    options,
  );
}

export type ArticleSimilarity = (articleId: string, representativeId: string) => number;

/**
 * Same greedy grouping as `clusterArticles`, with similarities supplied by
 * the caller (for example, pairs computed by pgvector so raw vectors never
 * leave the database). Pairs the caller does not know may return -1.
 */
export function clusterArticlesBySimilarity(
  input: Array<Omit<ClusterArticle, "embedding">>,
  similarity: ArticleSimilarity,
  options: ClusteringOptions = {},
): ArticleCluster[] {
  const now = options.now ?? new Date();
  const windowMs = (options.windowHours ?? 48) * 60 * 60 * 1000;
  const threshold = options.similarityThreshold ?? 0.82;
  const articles = input
    .filter((article) => now.getTime() - article.publishedAt.getTime() <= windowMs)
    .filter((article, index, all) => all.findIndex((candidate) => candidate.id === article.id) === index)
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime() || a.id.localeCompare(b.id));
  const clusters: Array<ArticleCluster & { representative: string }> = [];

  for (const article of articles) {
    let best: (typeof clusters)[number] | undefined;
    let bestScore = threshold;
    for (const cluster of clusters) {
      const age = Math.abs(article.publishedAt.getTime() - cluster.lastUpdatedAt.getTime());
      if (age > windowMs) continue;
      const score = similarity(article.id, cluster.representative);
      if (score >= bestScore) {
        best = cluster;
        bestScore = score;
      }
    }
    if (best) {
      best.articleIds.push(article.id);
      best.similarities[article.id] = bestScore;
      best.firstSeenAt = new Date(Math.min(best.firstSeenAt.getTime(), article.publishedAt.getTime()));
      best.lastUpdatedAt = new Date(Math.max(best.lastUpdatedAt.getTime(), article.publishedAt.getTime()));
    } else {
      clusters.push({
        id: `cluster-${article.id}`,
        articleIds: [article.id],
        similarities: { [article.id]: 1 },
        firstSeenAt: article.publishedAt,
        lastUpdatedAt: article.publishedAt,
        representative: article.id,
      });
    }
  }

  return clusters.map(({ representative: _representative, ...cluster }) => cluster);
}

export { cosineSimilarity };
