export type ProjectCategory = 'All' | 'Fullstack' | 'Blockchain' | 'Distributed Backend' | 'Data Engineering';

export type InquiryScope =
  | 'Fullstack Java'
  | 'AI Engineering'
  | 'System Architecture'
  | 'Full-Time Role';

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
  category: Exclude<ProjectCategory, 'All'>;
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
  /** Public page where the issuer confirms the certificate. */
  verifyUrl?: string;
}

export interface EducationItem {
  institution: string;
  degree: string;
  year: string;
}

export interface PortfolioProfile {
  name: string;
  headline: string;
  roles: string[];
  /** Direction I am growing into; shown behind the hero "Future" area, not as a current role. */
  futureRole?: string;
  location: string;
  email: string;
  githubUrl: string;
  linkedinUrl: string;
  telegramHandle?: string;
  education?: EducationItem;
  portraitUrl: string;
  portraitAlt: string;
  manifesto: string;
  bioPrimary: string;
  bioSecondary: string;
  heroMetrics: ProjectMetric[];
}

export const PROJECT_CATEGORIES: ProjectCategory[] = [
  'All',
  'Fullstack',
  'Blockchain',
  'Distributed Backend',
  'Data Engineering',
];

export const INQUIRY_SCOPES: InquiryScope[] = [
  'Fullstack Java',
  'AI Engineering',
  'System Architecture',
  'Full-Time Role',
];

export const PORTFOLIO_PROFILE: PortfolioProfile = {
  name: 'Alikhan Serik',
  headline: 'Engineering resilient Java systems and fullstack products.',
  roles: ['Software Engineer', 'Fullstack Java Developer'],
  futureRole: 'AI Developer',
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
  portraitUrl: '/src/assets/images/portrait_engineer_1796230832781.jpg',
  portraitAlt: 'Editorial black and white architectural portrait of Alikhan Serik',
  manifesto:
    'I build Java and Spring Boot back ends with clean boundaries, strict API contracts and data that stays consistent between services.',
  bioPrimary:
    'I am a Software Engineering student at Astana IT University (graduating in 2027) and a Java developer. At Cushpen Group I worked on an enterprise healthcare platform built on microservices and Clean Architecture, in a Scrum team with strict CI/CD and code review.',
  bioSecondary:
    'Before that I wrote a Python parser that filled the Barbase product database with more than 370,000 products and barcodes. I care about clear contracts, typed mapping between layers and code the next developer can trust, and I am now growing into AI development.',
  heroMetrics: [
    {
      value: '370K+',
      label: 'Products Parsed',
      context: 'Barbase database filled from FoodRepo.org, with weekly auto-updates',
    },
    {
      value: '5 mo',
      label: 'Commercial Experience',
      context: 'Java and Python roles at companies in Astana',
    },
    {
      value: '7',
      label: 'Certificates',
      context: 'Networking, Spring Web MVC and AI fundamentals',
    },
  ],
};

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: 'defi-superapp',
    slug: 'defi-superapp',
    title: 'DeFi Super-App',
    subtitle: 'Modular, Upgradeable DeFi Protocol on Arbitrum',
    category: 'Blockchain',
    year: '2026',
    role: 'Blockchain engineering capstone',
    summary:
      'A full-stack DeFi protocol: a constant-product AMM with LP position NFTs and flash swaps, an overcollateralized lending engine on Chainlink price feeds, an auto-compounding ERC-4626 yield vault, a UUPS-upgradeable treasury and on-chain DAO governance.',
    challenge:
      'Keep the core AMM pools immutable while letting the treasury evolve, so upgrades stay under DAO control instead of a single admin key.',
    architecture: [
      'Constant-product (x · y = k) AMM with ERC-721 LP position NFTs, flash swaps and inline Yul math optimizations.',
      'Overcollateralized lending pools with interest rate models, priced through Chainlink feed adapters and TWAP helpers.',
      'UUPS-upgradeable treasury governed by an OpenZeppelin Governor with Timelock execution; indexing through The Graph.',
    ],
    outcome:
      'Deployed and verified on Arbitrum Sepolia, with security analysis, storage layouts, coverage and gas reports documented in the repository.',
    stack: ['Solidity', 'Foundry', 'OpenZeppelin', 'Chainlink', 'The Graph', 'React', 'Wagmi'],
    metrics: [
      { value: '7', label: 'Protocol Modules', context: 'Tokens, oracle, AMM, lending, vault, treasury, governance' },
      { value: 'L2', label: 'Arbitrum Sepolia', context: 'Contracts deployed and verified on the explorer' },
      { value: '4626', label: 'ERC Yield Vault', context: 'Auto-compounding vault on the ERC-4626 standard' },
    ],
    imageUrl: null,
    imageAlt: 'DeFi Super-App protocol',
    repositoryUrl: 'https://github.com/alikhan-s/defi-superapp',
    stars: 0,
  },
  {
    id: 'medical-platform',
    slug: 'medical-platform',
    title: 'Medical Scheduling',
    subtitle: 'Go Microservices with gRPC, NATS and Redis',
    category: 'Distributed Backend',
    year: '2026',
    role: 'Course project, Advanced Programming 2',
    summary:
      'A medical scheduling platform split into doctor and appointment services that talk over gRPC, persist to PostgreSQL and publish events through NATS, extended with a Redis layer and an asynchronous notification pipeline.',
    challenge:
      'Add caching, abuse protection and reliable notifications without changing a single domain model, use case or gRPC contract.',
    architecture: [
      'Cache-aside reads through Redis on doctor and appointment lookups, with invalidation ordered before each NATS event.',
      'Sliding-window rate limiter enforced as a gRPC unary interceptor.',
      'Goroutine worker pool in the notification service that calls an HTTP gateway, retries transient failures and dead-letters after the last attempt.',
    ],
    outcome:
      'A mock gateway that injects failures exercises the retry and dead-letter paths end to end.',
    stack: ['Go', 'gRPC', 'Protobuf', 'PostgreSQL', 'NATS', 'Redis', 'Docker'],
    metrics: [
      { value: '60 s', label: 'Cache TTL', context: 'Default cache-aside TTL on reads' },
      { value: '100/min', label: 'Rate Limit', context: 'Sliding window per IP, by default' },
      { value: '3', label: 'Workers', context: 'Default goroutine pool for notifications' },
    ],
    imageUrl: null,
    imageAlt: 'Medical scheduling platform',
    repositoryUrl: 'https://github.com/alikhan-s/medical-platform',
    stars: 0,
  },
  {
    id: 'cafe-app',
    slug: 'cafe-app',
    title: 'Coffee Cafe App',
    subtitle: 'Full-Stack MERN Ordering and Reservations',
    category: 'Fullstack',
    year: '2026',
    role: 'Solo full-stack developer',
    summary:
      'A cafe web app where guests browse and search the menu, order with automatic totals and book tables, and an admin dashboard manages menu items, orders and reservations.',
    challenge:
      'Serve two audiences from one codebase: guests who order and book, and staff who run the menu and the floor.',
    architecture: [
      'React 19 with Vite, Tailwind CSS and React Router v7; auth and cart state through the Context API.',
      'Express and MongoDB back end with Mongoose models for users, menu items, orders and reservations.',
      'JWT authentication with bcrypt, request validation, and menu images uploaded to Cloudinary through Multer.',
    ],
    outcome: 'Deployed on Vercel with a live demo; the free back-end host can take 10 to 15 seconds to wake up.',
    stack: ['React', 'Vite', 'Tailwind CSS', 'Node.js', 'Express', 'MongoDB', 'JWT'],
    metrics: [],
    imageUrl: null,
    imageAlt: 'Coffee Cafe App',
    repositoryUrl: 'https://github.com/alikhan-s/cafe-app',
    stars: 1,
    liveUrl: 'https://cafe-app-woad-seven.vercel.app/',
  },
  {
    id: 'barbase-parser',
    slug: 'barbase-parser',
    title: 'Barbase Parser',
    subtitle: 'Product Data Pipeline for a Barcode Database',
    category: 'Data Engineering',
    year: '2025',
    role: 'Python developer at Solutionary Inc.',
    summary:
      'A parser that filled the Barbase barcode database with product names and barcodes from FoodRepo.org, built as part of the Barbase tools ecosystem at Solutionary Inc.',
    challenge: 'Turn an open product catalogue into Barbase-ready records and keep them current without manual work.',
    architecture: [
      'Crawler and parser that convert source products into the Barbase format: barcode, name and image links.',
      'Automated weekly update so new products reach the database on their own.',
    ],
    outcome: 'More than 370,000 products processed into the Barbase database.',
    stack: ['Python', 'JavaScript', 'Web scraping'],
    metrics: [
      { value: '370K+', label: 'Products', context: 'Parsed from FoodRepo.org' },
      { value: 'Weekly', label: 'Auto-Update', context: 'New products picked up automatically' },
    ],
    imageUrl: null,
    imageAlt: 'Barbase parser',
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
      'Designing durable software architecture with explicit domain boundaries, strict observability, and pragmatic operational simplicity.',
    technologies: ['Clean Architecture', 'Microservices', 'gRPC & Protobuf', 'SOLID & Design Patterns', 'Docker', 'CI/CD & Git-flow'],
    proofPoint: 'Built gRPC calls between healthcare microservices with an anti-corruption layer that validates foreign keys.',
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
    title: 'AI Development',
    summary:
      'The direction I am growing into: retrieval pipelines, tool-calling agents and evaluation suites, built on the Java and TypeScript foundations I already ship.',
    technologies: ['LLM Orchestration', 'Hybrid RAG', 'pgvector & Embeddings', 'Spring AI', 'Prompt Evals & Guardrails', 'Python & TypeScript'],
    proofPoint: 'In progress: completed EPAM University’s Java Development with AI Tools course (Tech Orda).',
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
      'Built a parser that filled the Barbase database with product data and barcodes, processing more than 370,000 products from FoodRepo.org, with an automated weekly update.',
  },
];

export const CERTIFICATES: Certificate[] = [
  {
    year: '2026',
    title: 'CCNA: Introduction to Networks',
    verifyUrl: 'https://www.netacad.com/recognitions/verify/11bb70dd-f15b-4c66-bf78-8926591f79fa',
  },
  { year: '2026', title: 'IT Essentials' },
  {
    year: '2026',
    title: 'Java Development with AI Tools',
    verifyUrl: 'https://certificates.epam.com/certificates/a2dfdd87-8b16-4001-bb12-bbaee8939241',
  },
  {
    year: '2026',
    title: 'Spring Web MVC 6',
    verifyUrl:
      'https://www.linkedin.com/learning/certificates/1cc19ebeeff7aa73882bb2566ffc8357fdca4cc864fbb2e55cd78a74787a4f08',
  },
  {
    year: '2025',
    title: 'Artificial Intelligence Technology and Applications',
    verifyUrl:
      'https://kltstaticcontent.shixizhi.huawei.com/1365189427395223554/certificate/20250623/c2d5da7504f24526ba7a0587516d058d_ICT20250623002609c5f1988b59294880b51adf7294781150.png',
  },
  { year: '2025', title: 'Overview of AI' },
  { year: '2025', title: 'Search and AI' },
];

/** Tools from the resume skills list, the shipped projects and the editors I work in, shown as their logos.
    Only tools with an original logo in the icon set (see techIcons.ts) belong here. */
export const MARQUEE_DISCIPLINES: string[] = [
  // Row one: Java back end and its tooling
  'Java',
  'Spring Boot',
  'Spring Security',
  'Spring Data JPA',
  'Hibernate',
  'PostgreSQL',
  'gRPC',
  'Swagger / OpenAPI',
  'JUnit',
  'Maven',
  'Docker',
  'Git',
  'GitHub',
  'IntelliJ IDEA Ultimate',
  'Claude Code',
  'Postman',
  // Row two: other languages, web, data and chain
  'Go',
  'Redis',
  'NATS',
  'Python',
  'pandas',
  'JavaScript',
  'TypeScript',
  'Node.js',
  'Express',
  'MongoDB',
  'Mongoose',
  'JWT',
  'React',
  'Vite',
  'Tailwind CSS',
  'Solidity',
  'VS Code',
  'Antigravity',
  'Claude Design',
];
