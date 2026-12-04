export interface RankingFixtureData {
  title: string;
  user?: string;
  pokemon?: string[];
}

export function createRankingData(
  overrides: Partial<RankingFixtureData> = {},
): RankingFixtureData {
  return {
    title: overrides.title || 'Test Ranking',
    pokemon: overrides.pokemon || [],
    ...overrides,
  };
}
