import { normalizeTag } from './slug.js';

export interface MatchableResource {
  id: string;
  tags: string[];
  category: string;
  editorialState: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'WITHDRAWN';
  publishedAt?: Date | string | null;
}

export interface ResourceMatchResult<T extends MatchableResource> {
  resource: T;
  score: number;
  matchedSkills: string[];
  isManualPin: boolean;
}

const JOB_TO_RESOURCE_CATEGORY_HINTS: Record<string, string[]> = {
  software: ['cheat-sheets', 'interview-prep', 'roadmaps', 'notes'],
  data: ['cheat-sheets', 'notes', 'roadmaps', 'interview-prep'],
  analyst: ['cheat-sheets', 'interview-prep', 'notes'],
  it: ['notes', 'interview-prep', 'roadmaps'],
  electrical: ['notes', 'interview-prep'],
  management: ['interview-prep', 'roadmaps'],
  other: ['free-learning', 'interview-prep'],
};

/**
 * Matches published learning resources to a job using:
 * 1. Manual pinned IDs (preserved in order, unless excluded)
 * 2. Exact normalized skill-tag overlaps (highest weight)
 * 3. Category relevance tiebreaker
 * Unpublished/draft/withdrawn resources are NEVER surfaced.
 */
export function matchResourcesForJob<T extends MatchableResource>(params: {
  jobSkills: string[];
  jobCategory: string;
  resources: T[];
  pinnedResourceIds?: string[];
  excludedResourceIds?: string[];
  limit?: number;
}): ResourceMatchResult<T>[] {
  const {
    jobSkills,
    jobCategory,
    resources,
    pinnedResourceIds = [],
    excludedResourceIds = [],
    limit = 6,
  } = params;

  const normalizedJobSkills = new Set(jobSkills.map(normalizeTag).filter(Boolean));
  const excludedSet = new Set(excludedResourceIds.map(String));
  const pinnedOrder = new Map<string, number>();
  pinnedResourceIds.forEach((id, idx) => {
    if (!excludedSet.has(String(id))) {
      pinnedOrder.set(String(id), idx);
    }
  });

  const categoryHints = new Set(JOB_TO_RESOURCE_CATEGORY_HINTS[jobCategory.toLowerCase()] ?? []);
  const seen = new Set<string>();
  const pinnedResults: ResourceMatchResult<T>[] = [];
  const autoResults: ResourceMatchResult<T>[] = [];

  for (const resource of resources) {
    if (resource.editorialState !== 'PUBLISHED') continue;
    const rid = String(resource.id);
    if (excludedSet.has(rid) || seen.has(rid)) continue;
    seen.add(rid);

    const matchedSkills: string[] = [];
    for (const tag of resource.tags ?? []) {
      const norm = normalizeTag(tag);
      if (norm && normalizedJobSkills.has(norm)) {
        matchedSkills.push(norm);
      }
    }

    const isPinned = pinnedOrder.has(rid);
    const categoryBoost = categoryHints.has(resource.category) ? 1 : 0;
    const score = matchedSkills.length * 10 + (matchedSkills.length > 0 ? categoryBoost : 0);

    if (isPinned) {
      pinnedResults.push({
        resource,
        score: 1000 - (pinnedOrder.get(rid) ?? 0) + score,
        matchedSkills,
        isManualPin: true,
      });
    } else if (matchedSkills.length > 0) {
      // Only auto-suggest when there is at least 1 exact skill match (avoid loose irrelevant noise)
      autoResults.push({
        resource,
        score,
        matchedSkills,
        isManualPin: false,
      });
    }
  }

  pinnedResults.sort((a, b) => (pinnedOrder.get(a.resource.id) ?? 0) - (pinnedOrder.get(b.resource.id) ?? 0));
  autoResults.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.matchedSkills.length - a.matchedSkills.length;
  });

  return [...pinnedResults, ...autoResults].slice(0, limit);
}
