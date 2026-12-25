import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { Company, DEFAULT_SITE_SETTINGS, Job, Resource, SiteSettings } from '../models/index.js';
import { renderMarkdownToSafeHtml } from '../services/sanitize.js';
import { buildJobSlug, buildResourceSlug, normalizeTags, normalizeText, slugify } from '../services/slug.js';

/**
 * Local development seed script.
 * Strictly refuses to run in production so sample fixtures can never pollute live listings.
 */
async function main() {
  if (env.isProduction && process.env.ALLOW_PROD_SEED !== 'I_UNDERSTAND') {
    console.error('Refusing to seed sample fixtures in production environment.');
    process.exit(1);
  }
  if (!env.hasMongoUri) {
    console.error('MONGODB_URI is required to run seed script.');
    process.exit(1);
  }

  await connectDatabase();

  // Site settings
  await SiteSettings.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: DEFAULT_SITE_SETTINGS },
    { upsert: true }
  );

  const companiesSeed = [
    {
      name: 'Microsoft',
      website: 'https://careers.microsoft.com',
      summary: 'Global technology company building cloud, developer, and productivity platforms.',
    },
    {
      name: 'Infosys',
      website: 'https://www.infosys.com/careers',
      summary: 'Next-generation digital services and consulting leader headquartered in Bengaluru.',
    },
    {
      name: 'Razorpay',
      website: 'https://razorpay.com/jobs',
      summary: 'Indian fintech platform powering payments, payroll, and banking for businesses.',
    },
  ];

  const companies = [];
  for (const c of companiesSeed) {
    const normalizedName = normalizeText(c.name);
    const doc = await Company.findOneAndUpdate(
      { normalizedName },
      {
        $setOnInsert: {
          name: c.name,
          normalizedName,
          slug: slugify(c.name),
          website: c.website,
          summary: c.summary,
          verifiedSourceUrl: c.website,
        },
      },
      { upsert: true, new: true }
    );
    companies.push(doc);
  }

  // Resources
  const resSeed = [
    {
      title: 'SQL Interview Cheat Sheet for Freshers',
      category: 'cheat-sheets' as const,
      excerpt: 'Concise reference covering joins, window functions, GROUP BY, indexing, and common interview queries.',
      tags: ['sql', 'database', 'analyst', 'backend'],
      topic: 'SQL',
      level: 'beginner' as const,
      format: 'ARTICLE' as const,
      bodyMarkdown: `## Essential SQL Clauses\n\nUse \`WHERE\` to filter rows before grouping and \`HAVING\` to filter aggregated groups.\n\n## Window Functions Example\n\n\`\`\`sql\nSELECT\n  department,\n  employee_name,\n  salary,\n  DENSE_RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS rnk\nFROM employees;\n\`\`\`\n\n## Top Interview Checklist\n- Difference between \`INNER JOIN\`, \`LEFT JOIN\`, and \`FULL OUTER JOIN\`\n- Why \`UNION ALL\` is faster than \`UNION\`\n- Finding the second highest salary cleanly\n- Composite index column ordering`,
    },
    {
      title: 'DSA 30-Day Preparation Roadmap',
      category: 'roadmaps' as const,
      excerpt: 'Structured four-week plan covering arrays, sliding window, trees, graphs, and dynamic programming.',
      tags: ['dsa', 'java', 'python', 'algorithms', 'c++'],
      topic: 'Algorithms',
      level: 'intermediate' as const,
      format: 'ARTICLE' as const,
      bodyMarkdown: `## Week 1: Core Linear Structures\n- Arrays, Prefix Sums, Two Pointers, Sliding Window\n- Hashing and Frequency Maps\n\n## Week 2: Stacks, Queues & Linked Lists\n- Monotonic stack problems\n- Fast and slow pointer cycle detection\n\n## Week 3: Trees & Graphs\n- BFS/DFS traversals\n- Topological sort and shortest path basics\n\n## Week 4: Dynamic Programming & Mock Interviews\n- 1D/2D DP patterns\n- Practice explaining time and space complexity aloud`,
    },
    {
      title: 'React & TypeScript Short Notes',
      category: 'notes' as const,
      excerpt: 'Quick revision notes on hooks, rendering behavior, memoization, and strict typing patterns.',
      tags: ['react', 'typescript', 'javascript', 'frontend'],
      topic: 'Frontend',
      level: 'beginner' as const,
      format: 'ARTICLE' as const,
      bodyMarkdown: `## Core Hooks\n- \`useState\` for local component state\n- \`useEffect\` for synchronizing with external systems\n- \`useMemo\` / \`useCallback\` when profiling shows expensive recalculations\n\n## Type-Safe Props Example\n\`\`\`tsx\ninterface ButtonProps {\n  label: string;\n  variant?: 'primary' | 'secondary';\n  onClick: () => void;\n}\n\`\`\``,
    },
  ];

  for (const r of resSeed) {
    const slug = buildResourceSlug(r.title);
    await Resource.findOneAndUpdate(
      { slug },
      {
        $setOnInsert: {
          slug,
          title: r.title,
          category: r.category,
          excerpt: r.excerpt,
          bodyMarkdown: r.bodyMarkdown,
          bodyHtml: renderMarkdownToSafeHtml(r.bodyMarkdown),
          tags: normalizeTags(r.tags),
          topic: r.topic,
          level: r.level,
          format: r.format,
          authorName: 'Get Jobs Offcampus Editorial',
          licenseNote: 'Original sample fixture for local development only.',
          editorialState: 'PUBLISHED',
          publishedAt: new Date(),
        },
      },
      { upsert: true }
    );
  }

  // Sample jobs (development only)
  const now = new Date();
  const in10Days = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
  const in1Day = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const jobsSeed = [
    {
      company: companies[0],
      title: 'Software Engineer Intern (Sample)',
      category: 'software',
      employmentType: 'internship' as const,
      candidateSegment: 'fresher' as const,
      locations: [{ city: 'Bengaluru', state: 'Karnataka', country: 'India', label: 'Bengaluru, Karnataka' }],
      workMode: 'hybrid' as const,
      compensation: { disclosed: false, currency: 'INR' },
      qualifications: ['B.E./B.Tech', 'M.Tech', 'MCA'],
      branches: ['CSE', 'IT', 'ECE'],
      batchYears: [2026, 2027],
      experience: { disclosed: true, minYears: 0, maxYears: 0 },
      skills: ['dsa', 'java', 'python', 'sql'],
      deadlineMode: 'SPECIFIC_DATE' as const,
      deadlineAt: in10Days,
      isFeatured: true,
      applyUrl: 'https://careers.microsoft.com/',
      sourceUrl: 'https://careers.microsoft.com/',
      overview:
        'Sample development listing demonstrating a verified off-campus internship card, skills matching, and preparation resources.',
    },
    {
      company: companies[1],
      title: 'Systems Engineer Trainee (Sample)',
      category: 'it',
      employmentType: 'full-time' as const,
      candidateSegment: 'fresher' as const,
      locations: [{ city: 'Pune', state: 'Maharashtra', country: 'India', label: 'Pune / Pan India' }],
      workMode: 'on-site' as const,
      compensation: { disclosed: true, min: 360000, max: 400000, currency: 'INR', frequency: 'YEARLY' as const, displayText: '3.6 - 4.0 LPA' },
      qualifications: ['B.E./B.Tech', 'B.Sc', 'BCA'],
      branches: ['Any Engineering Branch'],
      batchYears: [2025, 2026],
      experience: { disclosed: true, minYears: 0, maxYears: 1 },
      skills: ['java', 'sql', 'dsa'],
      deadlineMode: 'SPECIFIC_DATE' as const,
      deadlineAt: in1Day,
      isFeatured: true,
      applyUrl: 'https://www.infosys.com/careers/',
      sourceUrl: 'https://www.infosys.com/careers/',
      overview: 'Sample closing-soon listing demonstrating the 2-day closing window badge.',
    },
    {
      company: companies[2],
      title: 'Frontend Engineer — React & TypeScript (Sample)',
      category: 'software',
      employmentType: 'full-time' as const,
      candidateSegment: 'experienced' as const,
      locations: [{ city: 'Bengaluru', state: 'Karnataka', country: 'India', label: 'Bengaluru (Hybrid)' }],
      workMode: 'hybrid' as const,
      compensation: { disclosed: false, currency: 'INR' },
      qualifications: ['B.E./B.Tech', 'Any Graduate'],
      branches: [],
      batchYears: [],
      experience: { disclosed: true, minYears: 1, maxYears: 3 },
      skills: ['react', 'typescript', 'javascript'],
      deadlineMode: 'OPEN_UNTIL_FILLED' as const,
      deadlineAt: null,
      isFeatured: false,
      applyUrl: 'https://razorpay.com/jobs/',
      sourceUrl: 'https://razorpay.com/jobs/',
      overview: 'Sample experienced role demonstrating open-until-filled deadline handling.',
    },
  ];

  for (const j of jobsSeed) {
    const existing = await Job.findOne({ companyId: j.company._id, normalizedTitle: normalizeText(j.title) });
    if (existing) continue;
    await Job.create({
      companyId: j.company._id,
      companyNameSnapshot: j.company.name,
      companyLogoSnapshot: j.company.logoUrl || '',
      slug: buildJobSlug(j.company.name, j.title.replace(/\s*\(Sample\)/i, ''), now.getFullYear()),
      slugLocked: true,
      title: j.title,
      normalizedTitle: normalizeText(j.title),
      category: j.category,
      employmentType: j.employmentType,
      candidateSegment: j.candidateSegment,
      locations: j.locations,
      workMode: j.workMode,
      compensation: j.compensation,
      qualifications: j.qualifications,
      branches: j.branches,
      batchYears: j.batchYears,
      experience: j.experience,
      skills: normalizeTags(j.skills),
      sections: {
        aboutCompany: renderMarkdownToSafeHtml(j.company.summary),
        overview: renderMarkdownToSafeHtml(j.overview),
        responsibilities: renderMarkdownToSafeHtml(
          '- Collaborate with product and engineering teams\n- Write clean, testable code\n- Participate in peer reviews'
        ),
        requiredQualifications: renderMarkdownToSafeHtml(
          '- Strong fundamentals in problem solving and computer science\n- Good communication skills'
        ),
        selectionProcess: renderMarkdownToSafeHtml(
          '1. Online Assessment\n2. Technical Interview\n3. Hiring Manager / HR Discussion'
        ),
      },
      applyUrl: j.applyUrl,
      sourceUrl: j.sourceUrl,
      deadlineMode: j.deadlineMode,
      deadlineAt: j.deadlineAt,
      deadlineDateOnly: true,
      verifiedAt: now,
      editorConfirmed: true,
      editorialState: 'PUBLISHED',
      publishedAt: now,
      isFeatured: j.isFeatured,
    });
  }

  console.log('Seed complete (development sample fixtures created).');
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
