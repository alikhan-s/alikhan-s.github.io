export function BarbaseSchematic() {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#111215] p-5 text-[#F2F1EC] dark:bg-[#16161B] sm:p-8">
      <svg
        viewBox="0 0 640 400"
        className="h-full w-full max-w-[600px]"
        role="img"
        aria-label="Barbase Parser data pipeline: FoodRepo API v3 to Paginated Scraper to Barbase JSON Schema and Weekly Sync"
      >
        <defs>
          <pattern id="barbase-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(242,241,236,0.06)" strokeWidth="1" />
          </pattern>
        </defs>

        <rect width="640" height="400" fill="url(#barbase-grid)" />

        {/* Header tag */}
        <text x="32" y="40" fill="rgba(242,241,236,0.55)" fontSize="11" fontFamily="JetBrains Mono, monospace">
          SOLUTIONARYME / BARBASE-TOOLS · PR #11
        </text>
        <text x="608" y="40" textAnchor="end" fill="rgba(242,241,236,0.55)" fontSize="11" fontFamily="JetBrains Mono, monospace">
          370,000+ PRODUCTS
        </text>

        {/* Flow connectors */}
        <g stroke="#F2F0EA" strokeOpacity="0.6" strokeWidth="1.5" fill="none">
          <path d="M 164 176 L 214 176" />
          <path d="M 416 176 L 466 176" />
          <path d="M 315 244 L 315 282" />
        </g>

        {/* Stage 1: FoodRepo API */}
        <g>
          <rect
            x="28"
            y="112"
            width="136"
            height="128"
            rx="8"
            fill="#181A1F"
            stroke="rgba(242,241,236,0.22)"
            strokeWidth="1"
          />
          <text x="96" y="148" textAnchor="middle" fill="#F2F1EC" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            FoodRepo v3
          </text>
          <text x="96" y="174" textAnchor="middle" fill="#B5B4AE" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
            REST / JSON API
          </text>
          <text x="96" y="196" textAnchor="middle" fill="#8C8B85" fontSize="10" fontFamily="JetBrains Mono, monospace">
            200 items / page
          </text>
          <text x="96" y="216" textAnchor="middle" fill="#8C8B85" fontSize="10" fontFamily="JetBrains Mono, monospace">
            multilingual names
          </text>
        </g>

        {/* Stage 2: Python Scraper & Resilience */}
        <g>
          <rect
            x="214"
            y="98"
            width="202"
            height="146"
            rx="8"
            fill="#181A1F"
            stroke="#F2F0EA"
            strokeWidth="1.3"
          />
          <text x="315" y="134" textAnchor="middle" fill="#F2F1EC" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            Python Ingestor
          </text>
          <text x="315" y="160" textAnchor="middle" fill="#D4D3CE" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
            cloudscraper session
          </text>
          <text x="315" y="182" textAnchor="middle" fill="#B5B4AE" fontSize="10" fontFamily="JetBrains Mono, monospace">
            5× exponential backoff
          </text>
          <text x="315" y="204" textAnchor="middle" fill="#B5B4AE" fontSize="10" fontFamily="JetBrains Mono, monospace">
            checkpoint every 100 pg
          </text>
          <text x="315" y="226" textAnchor="middle" fill="#8C8B85" fontSize="10" fontFamily="JetBrains Mono, monospace">
            lang → en fallback
          </text>
        </g>

        {/* Stage 3: Barbase Schema */}
        <g>
          <rect
            x="466"
            y="112"
            width="146"
            height="128"
            rx="8"
            fill="#181A1F"
            stroke="rgba(242,241,236,0.22)"
            strokeWidth="1"
          />
          <text x="539" y="148" textAnchor="middle" fill="#F2F1EC" fontSize="13" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            Barbase JSON
          </text>
          <text x="539" y="174" textAnchor="middle" fill="#B5B4AE" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
            barcode (EAN/GTIN)
          </text>
          <text x="539" y="196" textAnchor="middle" fill="#8C8B85" fontSize="10" fontFamily="JetBrains Mono, monospace">
            normalized name
          </text>
          <text x="539" y="216" textAnchor="middle" fill="#8C8B85" fontSize="10" fontFamily="JetBrains Mono, monospace">
            large image_links[]
          </text>
        </g>

        {/* Bottom Schedule Bar */}
        <g>
          <rect
            x="170"
            y="282"
            width="290"
            height="64"
            rx="8"
            fill="#181A1F"
            stroke="rgba(242,241,236,0.22)"
            strokeWidth="1"
          />
          <text x="315" y="310" textAnchor="middle" fill="#F2F1EC" fontSize="11.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            Weekly Automated Sync
          </text>
          <text x="315" y="330" textAnchor="middle" fill="#9CA3AF" fontSize="10" fontFamily="JetBrains Mono, monospace">
            370K+ indexed records · Zero manual work
          </text>
        </g>

        {/* Junction dots */}
        <circle cx="164" cy="176" r="3.5" fill="#F2F0EA" />
        <circle cx="214" cy="176" r="3.5" fill="#F2F0EA" />
        <circle cx="416" cy="176" r="3.5" fill="#F2F0EA" />
        <circle cx="466" cy="176" r="3.5" fill="#F2F0EA" />
        <circle cx="315" cy="244" r="3.5" fill="#F2F0EA" />
        <circle cx="315" cy="282" r="3.5" fill="#F2F0EA" />
      </svg>
    </div>
  );
}
