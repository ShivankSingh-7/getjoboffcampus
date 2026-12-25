import { normalizeText } from './slug.js';
import { canonicalizeUrlForCompare } from './sanitize.js';

export interface DuplicateCandidate {
  id: string;
  slug: string;
  title: string;
  companyId: string;
  externalRef?: string;
  applyUrl?: string;
  editorialState: string;
  reason: 'EXTERNAL_REF' | 'APPLY_URL' | 'COMPANY_AND_TITLE';
}

export interface DuplicateCheckInput {
  companyId: string;
  title: string;
  externalRef?: string;
  applyUrl?: string;
  excludeJobId?: string;
}

export function findDuplicatesInList(
  input: DuplicateCheckInput,
  existing: Array<{
    id: string;
    slug: string;
    title: string;
    companyId: string;
    externalRef?: string;
    applyUrl?: string;
    editorialState: string;
  }>
): DuplicateCandidate[] {
  const normTitle = normalizeText(input.title);
  const normRef = input.externalRef ? normalizeText(input.externalRef) : '';
  const canonUrl = input.applyUrl ? canonicalizeUrlForCompare(input.applyUrl) : '';

  const matches: DuplicateCandidate[] = [];
  for (const job of existing) {
    if (input.excludeJobId && String(job.id) === String(input.excludeJobId)) continue;
    if (job.editorialState === 'WITHDRAWN') continue;

    if (normRef && job.externalRef && normalizeText(job.externalRef) === normRef && String(job.companyId) === String(input.companyId)) {
      matches.push({ ...job, reason: 'EXTERNAL_REF' });
      continue;
    }
    if (canonUrl && job.applyUrl && canonicalizeUrlForCompare(job.applyUrl) === canonUrl) {
      matches.push({ ...job, reason: 'APPLY_URL' });
      continue;
    }
    if (String(job.companyId) === String(input.companyId) && normalizeText(job.title) === normTitle) {
      matches.push({ ...job, reason: 'COMPANY_AND_TITLE' });
    }
  }
  return matches;
}
