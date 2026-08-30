import { analysisSchema, type Analysis } from "@news/core";

export type AnalysisProvider = (input: {
  articleId: string;
  articleText: string;
  modelId: string;
  promptVersion: string;
}) => Promise<unknown>;

export function validateAnalysis(payload: unknown): Analysis {
  const parsed = analysisSchema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(`Invalid article analysis payload: ${parsed.error.message}`);
  }
  return parsed.data;
}

export async function analyzeArticle(
  input: {
    articleId: string;
    articleText: string;
    version: number;
    modelId: string;
    promptVersion: string;
  },
  provider: AnalysisProvider,
): Promise<Analysis> {
  const payload = await provider(input);
  return validateAnalysis({
    ...(payload as Record<string, unknown>),
    articleId: input.articleId,
    version: input.version,
    modelId: input.modelId,
    promptVersion: input.promptVersion,
  });
}
