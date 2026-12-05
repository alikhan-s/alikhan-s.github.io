export function SchematicVisual() {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#111215] text-[#F2F1EC] flex items-center justify-center p-6 sm:p-10">
      <svg
        viewBox="0 0 640 360"
        className="h-full w-full max-w-[600px]"
        role="img"
        aria-label="Architectural topology schematic of Kinetix Gateway"
      >
        <defs>
          <pattern id="kinetix-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke="rgba(242,241,236,0.07)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect width="640" height="360" fill="url(#kinetix-grid)" />

        {/* Routing conduits */}
        <g stroke="#F2F0EA" strokeOpacity="0.65" strokeWidth="1.5" fill="none">
          <path d="M 148 180 C 205 180, 210 105, 268 105" />
          <path d="M 148 180 L 268 180" />
          <path d="M 148 180 C 205 180, 210 255, 268 255" />
          <path d="M 412 105 C 455 105, 455 140, 496 140" />
          <path d="M 412 180 L 496 180" />
          <path d="M 412 255 C 455 255, 455 220, 496 220" />
        </g>

        {/* Ingress Node */}
        <g>
          <rect
            x="40"
            y="144"
            width="108"
            height="72"
            rx="6"
            fill="#181A1F"
            stroke="rgba(242,241,236,0.22)"
            strokeWidth="1"
          />
          <text
            x="94"
            y="175"
            textAnchor="middle"
            fill="#F2F1EC"
            fontSize="12"
            fontFamily="JetBrains Mono, monospace"
          >
            Edge Ingress
          </text>
          <text
            x="94"
            y="196"
            textAnchor="middle"
            fill="#9CA3AF"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            22k sockets
          </text>
        </g>

        {/* Central Netty Policy Ring */}
        <g>
          <rect
            x="268"
            y="76"
            width="144"
            height="58"
            rx="6"
            fill="#181A1F"
            stroke="#F2F0EA"
            strokeWidth="1.2"
          />
          <text
            x="340"
            y="102"
            textAnchor="middle"
            fill="#F2F1EC"
            fontSize="11.5"
            fontFamily="JetBrains Mono, monospace"
          >
            Token Bucket
          </text>
          <text
            x="340"
            y="120"
            textAnchor="middle"
            fill="#D4D3CE"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            Redis Lua Sync
          </text>

          <rect
            x="268"
            y="151"
            width="144"
            height="58"
            rx="6"
            fill="#181A1F"
            stroke="rgba(242,241,236,0.24)"
            strokeWidth="1"
          />
          <text
            x="340"
            y="177"
            textAnchor="middle"
            fill="#F2F1EC"
            fontSize="11.5"
            fontFamily="JetBrains Mono, monospace"
          >
            Netty Event Loop
          </text>
          <text
            x="340"
            y="195"
            textAnchor="middle"
            fill="#9CA3AF"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            Zero-Copy Proxy
          </text>

          <rect
            x="268"
            y="226"
            width="144"
            height="58"
            rx="6"
            fill="#181A1F"
            stroke="rgba(242,241,236,0.24)"
            strokeWidth="1"
          />
          <text
            x="340"
            y="252"
            textAnchor="middle"
            fill="#F2F1EC"
            fontSize="11.5"
            fontFamily="JetBrains Mono, monospace"
          >
            Canary Router
          </text>
          <text
            x="340"
            y="270"
            textAnchor="middle"
            fill="#9CA3AF"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            JWT &amp; Circuit Breaker
          </text>
        </g>

        {/* Downstream Services */}
        <g>
          <rect
            x="496"
            y="112"
            width="104"
            height="136"
            rx="6"
            fill="#181A1F"
            stroke="rgba(242,241,236,0.2)"
            strokeWidth="1"
          />
          <text
            x="548"
            y="156"
            textAnchor="middle"
            fill="#F2F1EC"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
          >
            gRPC Mesh
          </text>
          <line
            x1="516"
            y1="176"
            x2="580"
            y2="176"
            stroke="rgba(242,241,236,0.12)"
            strokeWidth="1"
          />
          <text
            x="548"
            y="198"
            textAnchor="middle"
            fill="#D4D3CE"
            fontSize="11"
            fontFamily="JetBrains Mono, monospace"
          >
            3.8 ms p99
          </text>
          <text
            x="548"
            y="218"
            textAnchor="middle"
            fill="#9CA3AF"
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            0 dropped
          </text>
        </g>

        {/* Subtle junction dots */}
        <circle cx="148" cy="180" r="3" fill="#F2F0EA" />
        <circle cx="268" cy="105" r="3" fill="#F2F0EA" />
        <circle cx="268" cy="180" r="3" fill="#F2F0EA" />
        <circle cx="268" cy="255" r="3" fill="#F2F0EA" />
        <circle cx="496" cy="180" r="3" fill="#F2F0EA" />
      </svg>
    </div>
  );
}
