export type ProjectCategory =
  | 'Distributed Backend'
  | 'Blockchain'
  | 'AI & ML'
  | 'Fullstack'
  | 'Data Engineering';

export interface ProjectMetric {
  label: string;
  value: string;
  context: string;
}

export interface PortfolioProject {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: ProjectCategory;
  year: string;
  role: string;
  summary: string;
  challenge: string;
  architecture: string[];
  outcome: string;
  stack: string[];
  metrics: ProjectMetric[];
  imageUrl: string | null;
  imageAlt: string;
  /** Optional custom architectural diagram rendered when no screenshot is used. */
  schematicId?: 'barbase-parser';
  /** Null for private repositories: visitors could not open the link. */
  repositoryUrl: string | null;
  liveUrl?: string;
  /** Set when the repository is someone else's and I contributed to it (owner/name); shown as a Contribution badge. */
  upstreamRepo?: string;
  /** GitHub stars at build time; the page refreshes it live where the network allows. */
  stars?: number;
}

export interface CapabilityPillar {
  index: string;
  /** A direction I am growing into, not current experience. */
  next?: boolean;
  title: string;
  summary: string;
  technologies: string[];
  proofPoint: string;
}

export interface ExperienceItem {
  period: string;
  role: string;
  organization: string;
  location: string;
  impact: string;
}

export interface Certificate {
  year: string;
  title: string;
  issuer: string;
  /** Public page or artifact where the issuer confirms the certificate. */
  verifyUrl?: string;
  /** Button label override when the link points to a hosted certificate file rather than a verification portal. */
  verifyLabel?: string;
}

export interface EducationItem {
  institution: string;
  degree: string;
  year: string;
}

export interface PortfolioProfile {
  name: string;
  roles: string[];
  /** Direction I am growing into; shown beside current roles in the hero. */
  futureRole?: string;
  location: string;
  email: string;
  githubUrl: string;
  linkedinUrl: string;
  telegramHandle?: string;
  /** Drop your CV at public/resume.pdf and set '/resume.pdf' to enable the Resume button in the header and hero. */
  resumeUrl?: string;
  education?: EducationItem;
  manifesto: string;
  bioPrimary: string;
  bioSecondary: string;
  heroMetrics: ProjectMetric[];
}

export const PORTFOLIO_PROFILE: PortfolioProfile = {
  name: 'Alikhan Serik',
  roles: ['Software Engineer', 'Fullstack Java Developer'],
  futureRole: 'AI & ML Engineer',
  location: 'Astana · On-site, hybrid or remote',
  email: 'serikalikhan870@gmail.com',
  githubUrl: 'https://github.com/alikhan-s',
  linkedinUrl: 'https://www.linkedin.com/in/alikhan-serik-a32531376',
  telegramHandle: 'uk1yo_6',
  education: {
    institution: 'Astana IT University',
    degree: 'BSc, Information Technology, Software Engineering',
    year: '2027',
  },
  manifesto:
    'I build Java and Spring Boot back ends with clean boundaries, strict API contracts and data that stays consistent between services.',
  bioPrimary:
    'I am a Software Engineering student at Astana IT University (graduating in 2027) and a Java developer. At Cushpen Group I worked on an enterprise healthcare platform built on microservices and Clean Architecture, in a Scrum team with CI/CD and code review.',
  bioSecondary:
    'Before that I wrote a Python parser that filled the Barbase product database with more than 370,000 products and barcodes, and shipped an end-to-end NLP classifier for job postings. I care about clear contracts, typed mapping between layers and code the next developer can trust.',
  heroMetrics: [
    {
      value: '370K+',
      label: 'Products Ingested',
      context: 'FoodRepo.org → Barbase barcode pipeline at Solutionary Inc.',
    },
    {
      value: '364',
      label: 'Automated Tests',
      context: '231 Foundry (100% lines) · 86 pytest · 29 Go -race · 18 Jest security',
    },
    {
      value: '5',
      label: 'Shipped Projects',
      context: 'Distributed Go, Arbitrum DeFi, bilingual NLP/ML, MERN & data pipelines',
    },
  ],
};

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'medical-platform',
    slug: 'medical-platform',
    title: 'Medical Scheduling',
    subtitle: 'Event-Driven Go Microservices over gRPC, NATS & Redis',
    category: 'Distributed Backend',
    year: '2026',
    role: 'Backend engineering project',
    summary:
      'Four-service Go platform (`doctor-s`, `appointment-s`, `notification-service`, `mock-gateway`) communicating over Protocol Buffer gRPC with isolated PostgreSQL databases, Redis cache-aside & rate limiting, and NATS async delivery.',
    challenge:
      'Layer Redis caching, per-IP sliding-window rate limiting, and reliable webhook retries onto Clean Architecture services without leaking infrastructure concerns into domain use cases.',
    architecture: [
      'Decorator chain (`repository → core usecase → Redis cache → NATS events`) ensures cache updates only happen after PostgreSQL commits and NATS emits only after cache consistency.',
      'Sliding-window gRPC UnaryServerInterceptor backed by Redis ZSETs (100 req/min default, failing open on Redis outages) plus synchronous `CheckDoctor` validation across services.',
      'Worker pool (`WORKER_POOL_SIZE=3`) consuming NATS `appointments.status_updated` events with SHA-256 24-hour Redis idempotency, exponential backoff (`1s → 2s → 4s`), and structured `dead_letter` JSON logging.',
      'Multi-stage distroless Docker Compose stack verified by 29 unit tests (`go test -race` across 9 suites using `miniredis`, `bufconn`, and `httptest`).',
    ],
    outcome:
      'All 29 race-checked tests pass in CI (`go test -race`), and end-to-end Docker Compose runs prove automatic retry recovery against a mock gateway injecting 20% 503 failures.',
    stack: ['Go', 'gRPC', 'Protobuf', 'PostgreSQL', 'NATS', 'Redis', 'Docker'],
    metrics: [
      { value: '4', label: 'Go Services', context: 'doctor-s, appointment-s, notification-service, mock-gateway' },
      { value: '29', label: 'Race-Tested Units', context: 'go test -race across 9 suites with miniredis & bufconn' },
      { value: 'SHA-256', label: 'Idempotent Delivery', context: '24 h Redis dedup, 1s–4s backoff & JSON DLQ' },
    ],
    imageUrl: '/images/projects/medical-platform.webp',
    imageAlt: 'Docker Compose logs showing notification-service retrying 503 responses with exponential backoff and succeeding',
    repositoryUrl: 'https://github.com/alikhan-s/medical-platform',
    stars: 0,
  },
  {
    id: 'defi-superapp',
    slug: 'defi-superapp',
    title: 'DeFi Super-App',
    subtitle: 'Modular, Upgradeable DeFi Protocol on Arbitrum',
    category: 'Blockchain',
    year: '2026',
    role: 'Co-author, blockchain engineering capstone',
    summary:
      'Full-stack DeFi suite on Arbitrum Sepolia: constant-product AMM with ERC-721 LP position NFTs and flash swaps, Chainlink-backed lending market, ERC-4626 yield vault, UUPS treasury, Subgraph indexer, and React/Wagmi dApp.',
    challenge:
      'Keep core AMM pools immutable while routing protocol fees to a UUPS-upgradeable treasury governed strictly by a timelocked DAO rather than an EOA admin key.',
    architecture: [
      'Constant-product (`x · y = k`) AMM with ERC-721 LP position NFTs, flash swaps, CREATE2 pair factory, and inline Yul swap math cutting `getAmountOut` gas from 676 to 291 (−56.9%).',
      'Overcollateralized lending market and ERC-4626 auto-compounding `YieldVault`, priced through `ChainlinkPriceOracle` staleness checks and indexed by a The Graph subgraph.',
      'UUPS treasury (`TreasuryV1 → V2`) under `ProtocolTimelock` (2-day delay) and `ProtocolGovernor` (`ERC20Votes`, 1% proposal threshold, 4% quorum) with deployer EOA admin roles renounced.',
    ],
    outcome:
      '10 contracts deployed and verified on Arbitrum Sepolia (`421614`); 231 Foundry tests (100% line & function coverage across 504 lines, 97.12% branches) and Slither 0.11.5 static analysis with 0 High/Medium findings.',
    stack: ['Solidity', 'Foundry', 'OpenZeppelin', 'Chainlink', 'The Graph', 'React', 'TypeScript', 'Wagmi'],
    metrics: [
      { value: '231', label: 'Foundry Tests', context: '100% line & function coverage (504/504 lines, 97.1% branches)' },
      { value: '−56.9%', label: 'Yul Gas Cut', context: '291 vs 676 gas in Solidity; 10 verified Arbitrum Sepolia contracts' },
      { value: '0 H / 0 M', label: 'Slither Audit', context: 'slither 0.11.5, 11 exploit tests & 2-day DAO timelock' },
    ],
    imageUrl: '/images/projects/defi-superapp.webp',
    imageAlt: 'DeFi Super-App React and Wagmi Swap interface',
    repositoryUrl: 'https://github.com/alikhan-s/defi-superapp',
    stars: 0,
  },
  {
    id: 'job-level-classifier',
    slug: 'job-level-classifier',
    title: 'Job Level Classifier',
    subtitle: 'Bilingual NLP Pipeline & Streamlit App for Job Classification',
    category: 'AI & ML',
    year: '2026',
    role: 'Lead author, NLP & ML engineering project',
    summary:
      'End-to-end ML pipeline predicting entry-level vs experienced roles for non-IT job postings (82% German, 18% English) where 46% of Arbeitnow listings omit experience tags, paired with an explainable Streamlit screening app.',
    challenge:
      'Collect verifiable job data responsibly, prevent PII and text leakage, compare interpretable models against multilingual transformer embeddings under class imbalance (13.3% positives), and serve light inference without PyTorch.',
    architecture: [
      'Polite Arbeitnow API collector with SHA-256 byte-for-byte manifests (`7,291 → 6,790` deduplicated postings), deterministic non-IT scope filter (`1,761` clean postings), and regex masking for `EMAIL`, `URL`, and `PHONE`.',
      '5-fold stratified CV comparing a 22-feature structured RandomForest (`0.815` test macro-F1, `0.749` PR-AUC, 74% precision) against TF-IDF + Logistic Regression (`0.750`), frozen 384-d `intfloat/multilingual-e5-small` embeddings (`0.739`), and a stacked ensemble (`0.772` PR-AUC).',
      'Lightweight Streamlit app and CLI predictor with feature/term attribution and automatic title-only fallback stack (`0.792` test macro-F1), backed by Data Card, Model Card, and 86 offline `pytest` tests in CI.',
    ],
    outcome:
      'Selected structured RandomForest achieves 0.815 test macro-F1 and 74% precision for human-in-the-loop screening, running cleanly on Streamlit Cloud without heavy runtime dependencies.',
    stack: ['Python', 'scikit-learn', 'pandas', 'Transformers', 'TF-IDF', 'Streamlit', 'pytest'],
    metrics: [
      { value: '0.815', label: 'Test Macro-F1', context: '0.749 PR-AUC & 74% precision on held-out test split' },
      { value: '6,790', label: 'Postings Curated', context: 'SHA-256 verified Arbeitnow snapshot (82% DE, 18% EN)' },
      { value: '86', label: 'Pytest Tests', context: '11 test modules & Ruff checks in GitHub Actions CI' },
    ],
    imageUrl: '/images/projects/job-level-classifier.webp',
    imageAlt: 'Job Level Classifier Streamlit app predicting 75% entry-level probability with engineered feature breakdown',
    repositoryUrl: 'https://github.com/alikhan-s/job-level-classifier',
    stars: 0,
  },
  {
    id: 'cafe-app',
    slug: 'cafe-app',
    title: 'Coffee Cafe App',
    subtitle: 'Security-Hardened MERN Ordering, Reservations & Admin Platform',
    category: 'Fullstack',
    year: '2026',
    role: 'Solo full-stack developer',
    summary:
      'Full-stack React 19 and Express 5 cafe platform where customers search the menu, place orders with server-authoritative totals, and book tables, while admins manage menu uploads, fulfillment, and reservations.',
    challenge:
      'Harden a dual-audience MERN app against price tampering, role escalation, oversized uploads, and brute-force auth while keeping customer checkout instant.',
    architecture: [
      'Server-authoritative checkout (`backend/config/pricing.js`) discards client-supplied prices/totals, validates integer quantities (`1–50`) against MongoDB, and computes shipping and 15% tax server-side.',
      'Hardened Express 5 API with `helmet`, strict `CLIENT_URL` CORS allowlist, 20 req/15 min auth rate limiting, hardcoded `role: "user"` on registration, and admin-only 2 MB Cloudinary image uploads.',
      'React 19 + Vite 7 + Tailwind CSS + React Router v7 SPA backed by 16 documented REST routes and 18 integration security tests (`Jest + Supertest + mongodb-memory-server`).',
    ],
    outcome: 'Live demo deployed on Vercel with GitHub Actions CI running ESLint, Jest security tests, and Vite production builds (free-tier backend takes 10–15 s on cold start).',
    stack: ['React', 'Vite', 'Tailwind CSS', 'Node.js', 'Express', 'MongoDB', 'JWT'],
    metrics: [
      { value: '16', label: 'REST Endpoints', context: 'Auth, paginated menu, server-priced orders, tables, uploads' },
      { value: '18', label: 'Security Tests', context: 'Jest, Supertest & mongodb-memory-server in CI' },
      { value: 'Live', label: 'Vercel Deploy', context: 'Production SPA backed by hardened Express 5 API' },
    ],
    imageUrl: '/images/projects/cafe-app.webp',
    imageAlt: 'Coffee Cafe App menu browsing and cart interface',
    repositoryUrl: 'https://github.com/alikhan-s/cafe-app',
    stars: 3,
    liveUrl: 'https://cafe-app-woad-seven.vercel.app/',
  },
  {
    id: 'barbase-parser',
    slug: 'barbase-parser',
    title: 'Barbase Parser',
    subtitle: 'Product Data Pipeline for an Open Barcode Database',
    category: 'Data Engineering',
    year: '2025',
    role: 'Python developer at Solutionary Inc.',
    summary:
      'Automated FoodRepo API v3 ingestion pipeline contributing to `solutionaryme/barbase-tools`, populating the Barbase barcode catalogue with more than 370,000 products, multilingual names, and image links.',
    challenge: 'Replace brittle manual scraping with a resilient, Cloudflare-tolerant ingestion pipeline that normalizes records into Barbase JSON and updates weekly.',
    architecture: [
      'Paginated FoodRepo API v3 client (`200` items/page) using `cloudscraper` with 5-attempt exponential retry backoff, randomized pacing, and checkpoint backups every 100 pages.',
      'Normalizes each item to the Barbase schema (`barcode`, multilingual `display_name_translations` with English fallback, large `image_links`) and ships via merged upstream PR #11.',
    ],
    outcome: 'More than 370,000 products ingested into Barbase with automated weekly incremental updates.',
    stack: ['Python', 'JavaScript', 'Web scraping'],
    metrics: [
      { value: '370K+', label: 'Products Indexed', context: 'Parsed from FoodRepo.org into Barbase schema' },
      { value: 'PR #11', label: 'Merged Upstream', context: 'Contributed to solutionaryme/barbase-tools' },
      { value: 'Weekly', label: 'Automated Sync', context: '5-retry backoff & 100-page checkpoint saves' },
    ],
    imageUrl: null,
    imageAlt: 'Barbase Parser data pipeline schematic',
    schematicId: 'barbase-parser',
    repositoryUrl: 'https://github.com/solutionaryme/barbase-tools',
    upstreamRepo: 'solutionaryme/barbase-tools',
    stars: 6,
  },
];

export const CAPABILITY_PILLARS: CapabilityPillar[] = [
  {
    index: '01',
    title: 'Software Engineering',
    summary:
      'Designing durable software architecture with explicit domain boundaries, automated test coverage, and pragmatic operational simplicity.',
    technologies: ['Clean Architecture', 'Microservices', 'gRPC & Protobuf', 'SOLID & Design Patterns', 'Docker', 'CI/CD & Git-flow'],
    proofPoint: 'Built gRPC calls between healthcare microservices with an anti-corruption layer and shipped 29 race-tested Go microservice units.',
  },
  {
    index: '02',
    title: 'Fullstack Java Development',
    summary:
      'Java and Spring Boot back ends with PostgreSQL, typed DTO mapping and documented REST APIs, plus Node.js and React when a product needs them.',
    technologies: ['Java', 'Spring Boot', 'Spring Data JPA / Hibernate', 'PostgreSQL', 'MapStruct', 'Swagger / OpenAPI', 'Node.js & React'],
    proofPoint: 'Refactored legacy modules with MapStruct mapping and standardized REST contracts with OpenAPI and jakarta validation.',
  },
  {
    index: '03',
    next: true,
    title: 'AI & ML Engineering',
    summary:
      'Building applied NLP classifiers, retrieval pipelines, and evaluated AI workflows grounded in reproducible data splits and strict software engineering.',
    technologies: ['scikit-learn & TF-IDF', 'Transformers & Embeddings', 'Hybrid RAG', 'Spring AI', 'Prompt Evals & Guardrails', 'Python & TypeScript'],
    proofPoint: 'Shipped Job Level Classifier (0.815 test macro-F1, 86 pytest tests) and completed EPAM University’s Java Development with AI Tools.',
  },
];

export const EXPERIENCE_TIMELINE: ExperienceItem[] = [
  {
    period: 'Jun 2026 — Jul 2026',
    role: 'Java Developer',
    organization: 'Cushpen Group',
    location: 'Astana',
    impact:
      'Enterprise healthcare platform on microservices and Clean Architecture: CRUD for the MenuItems navigation module, MapStruct refactoring of BedProfiles and UserProfile, OpenAPI contracts with jakarta validation, and gRPC/Protobuf calls between user-m and resource-m through an anti-corruption layer.',
  },
  {
    period: 'Oct 2025 — Dec 2025',
    role: 'Python Developer',
    organization: 'Solutionary Inc.',
    location: 'Astana',
    impact:
      'Built a FoodRepo API v3 parser (`solutionaryme/barbase-tools`, PR #11) that filled the Barbase database with more than 370,000 products and barcodes, with 5-retry backoff, 100-page checkpoints, and automated weekly updates.',
  },
];

export const CERTIFICATES: Certificate[] = [
  {
    year: '2026',
    title: 'CCNA: Introduction to Networks',
    issuer: 'Cisco Networking Academy',
    verifyUrl: 'https://www.netacad.com/recognitions/verify/11bb70dd-f15b-4c66-bf78-8926591f79fa',
  },
  {
    year: '2026',
    title: 'Java Development with AI Tools',
    issuer: 'EPAM University',
    verifyUrl: 'https://certificates.epam.com/certificates/a2dfdd87-8b16-4001-bb12-bbaee8939241',
  },
  {
    year: '2026',
    title: 'Spring Web MVC 6',
    issuer: 'LinkedIn Learning',
    verifyUrl:
      'https://www.linkedin.com/learning/certificates/1cc19ebeeff7aa73882bb2566ffc8357fdca4cc864fbb2e55cd78a74787a4f08',
  },
  {
    year: '2025',
    title: 'Artificial Intelligence Technology and Applications',
    issuer: 'Huawei ICT Academy',
    verifyUrl:
      'https://kltstaticcontent.shixizhi.huawei.com/1365189427395223554/certificate/20250623/c2d5da7504f24526ba7a0587516d058d_ICT20250623002609c5f1988b59294880b51adf7294781150.png',
    verifyLabel: 'Certificate',
  },
];

/** Core engineering technologies (each key must have a matching logo in techIcons.ts). */
export const MARQUEE_DISCIPLINES: string[] = [
  // Row one: Java, distributed backend & infra
  'Java',
  'Spring Boot',
  'Spring Security',
  'Spring Data JPA',
  'Hibernate',
  'PostgreSQL',
  'Go',
  'gRPC',
  'Redis',
  'NATS',
  'Swagger / OpenAPI',
  'JUnit',
  'Maven',
  'Docker',
  'Git',
  // Row two: Python/ML, fullstack web & chain
  'Python',
  'pandas',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'Express',
  'MongoDB',
  'Mongoose',
  'JWT',
  'React',
  'Vite',
  'Tailwind CSS',
  'Solidity',
  'Postman',
  'GitHub',
];
