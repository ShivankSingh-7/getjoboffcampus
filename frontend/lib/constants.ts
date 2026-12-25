import type { PublicSettingsDTO, ResourceCategory } from './types';

export const SITE_NAME = 'Get Jobs Offcampus';
export const DEFAULT_SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, '');

export const JOB_CATEGORIES = [
  { value: 'software', label: 'Software Engineering' },
  { value: 'data', label: 'Data & AI' },
  { value: 'analyst', label: 'Business / Data Analyst' },
  { value: 'it', label: 'IT & Systems' },
  { value: 'electrical', label: 'Electrical / Core' },
  { value: 'management', label: 'Management / Product' },
  { value: 'other', label: 'Other' },
] as const;

export const EMPLOYMENT_TYPES = [
  { value: 'full-time', label: 'Full-Time' },
  { value: 'internship', label: 'Internship' },
  { value: 'contract', label: 'Contract' },
  { value: 'part-time', label: 'Part-Time' },
  { value: 'other', label: 'Other' },
] as const;

export const WORK_MODES = [
  { value: 'on-site', label: 'On-site' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'remote', label: 'Remote' },
  { value: 'not-disclosed', label: 'Not disclosed' },
] as const;

export const CANDIDATE_SEGMENTS = [
  { value: 'fresher', label: 'Freshers' },
  { value: 'experienced', label: 'Experienced' },
  { value: 'both', label: 'Freshers & Experienced' },
] as const;

export const RESOURCE_CATEGORIES: Array<{
  slug: ResourceCategory;
  label: string;
  description: string;
}> = [
  {
    slug: 'cheat-sheets',
    label: 'Cheat Sheets',
    description: 'Concise quick-reference sheets for SQL, DSA, Git, Python, and core CS topics.',
  },
  {
    slug: 'notes',
    label: 'Short Notes',
    description: 'Crisp revision notes built for fast placement and technical round prep.',
  },
  {
    slug: 'interview-prep',
    label: 'Interview Preparation',
    description: 'Frequently asked questions, system design guides, and HR prep checklists.',
  },
  {
    slug: 'roadmaps',
    label: 'Career Roadmaps',
    description: 'Step-by-step learning paths for SDE, Data Analyst, Frontend, and Backend roles.',
  },
  {
    slug: 'free-learning',
    label: 'Free Learning Resources',
    description: 'Curated official documentation, open courses, and verified free practice links.',
  },
];

export const COMMON_QUALIFICATIONS = [
  'B.E./B.Tech',
  'M.E./M.Tech',
  'MCA',
  'BCA',
  'B.Sc',
  'M.Sc',
  'MBA',
  'Any Graduate',
  'Diploma',
];

export const COMMON_BRANCHES = [
  'CSE',
  'IT',
  'ECE',
  'EEE',
  'Mechanical',
  'Civil',
  'Data Science',
  'AI/ML',
  'Any Engineering Branch',
  'All Branches',
];

export const COMMON_BATCHES = [2024, 2025, 2026, 2027, 2028];

export const DEFAULT_PUBLIC_SETTINGS: PublicSettingsDTO = {
  siteName: SITE_NAME,
  contactEmail: '',
  socialLinks: {
    whatsapp: 'https://whatsapp.com/channel/0029Vb9kAEA5vKAF0ou2zu2R',
    telegram: 'https://t.me/getjobsoffcampus',
    youtube: '',
    instagram: '',
  },
  jobCategories: JOB_CATEGORIES.map((c) => c.value),
  popularSkills: ['java', 'python', 'javascript', 'typescript', 'react', 'node.js', 'sql', 'dsa'],
  adsEnabled: false,
  adsenseClientId: '',
  emailAlertsAvailable: false,
  demoMode: false,
};

export function getResourceCategoryLabel(slug: string): string {
  return RESOURCE_CATEGORIES.find((c) => c.slug === slug)?.label ?? slug;
}

export function getJobCategoryLabel(value: string): string {
  return JOB_CATEGORIES.find((c) => c.value === value)?.label ?? value.charAt(0).toUpperCase() + value.slice(1);
}

export function getEmploymentTypeLabel(value: string): string {
  return EMPLOYMENT_TYPES.find((c) => c.value === value)?.label ?? value;
}

export function getWorkModeLabel(value: string): string {
  return WORK_MODES.find((c) => c.value === value)?.label ?? 'Not disclosed';
}
