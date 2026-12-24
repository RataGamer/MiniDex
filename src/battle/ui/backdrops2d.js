export const SCENARIOS_2D = [
  { id: 'random', name: 'Aleatorio', icon: '🎲', desc: 'Cambia de fondo en cada combate' },
  { id: 'champions', name: 'Estadio Campeones', icon: '🏟️', desc: 'Estadio nocturno con focos y gradas ilustradas' },
  { id: 'meadow', name: 'Pradera', icon: '🌿', desc: 'Campo soleado estilo clásico con colinas y nubes' },
  { id: 'volcano', name: 'Cráter Volcánico', icon: '🌋', desc: 'Roca volcánica con cielo encendido y magma' },
  { id: 'glacier', name: 'Cumbre Helada', icon: '❄️', desc: 'Pista helada con auroras y picos nevados' },
  { id: 'astral', name: 'Templo Astral', icon: '✨', desc: 'Cielo estrellado con ruinas y anillos dorados' },
];

export function getScenario2DMeta(id) {
  return SCENARIOS_2D.find((s) => s.id === id) || SCENARIOS_2D[1];
}

export function buildBackdropSvg(scenarioId) {
  switch (scenarioId) {
    case 'meadow':
      return `<svg viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="md-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3c8ce7"/>
            <stop offset="56%" stop-color="#87c5f8"/>
            <stop offset="100%" stop-color="#d8f0ff"/>
          </linearGradient>
          <linearGradient id="md-gnd" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#69b853"/>
            <stop offset="45%" stop-color="#4e9c41"/>
            <stop offset="100%" stop-color="#2e6b29"/>
          </linearGradient>
          <radialGradient id="md-sun" cx="0.82" cy="0.18" r="0.22">
            <stop offset="0%" stop-color="#fffce0" stop-opacity="0.95"/>
            <stop offset="45%" stop-color="#ffe899" stop-opacity="0.35"/>
            <stop offset="100%" stop-color="#ffe899" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1000" height="175" fill="url(#md-sky)"/>
        <rect width="1000" height="175" fill="url(#md-sun)"/>
        <g fill="#ffffff" opacity="0.82">
          <ellipse cx="160" cy="46" rx="68" ry="18"/><ellipse cx="195" cy="36" rx="44" ry="16"/>
          <ellipse cx="480" cy="34" rx="76" ry="19"/><ellipse cx="520" cy="24" rx="48" ry="15"/>
          <ellipse cx="860" cy="82" rx="62" ry="16"/><ellipse cx="890" cy="72" rx="38" ry="13"/>
        </g>
        <path d="M0 156 Q150 76 320 140 Q500 66 690 136 Q860 76 1000 132 L1000 185 L0 185 Z" fill="#4f9347"/>
        <path d="M0 160 Q190 108 410 156 Q640 102 830 150 Q930 124 1000 148 L1000 185 L0 185 Z" fill="#3f8037"/>
        <g fill="#2b6129">
          <polygon points="82,158 106,94 130,158"/><polygon points="90,130 106,80 122,130"/>
          <polygon points="150,160 170,108 190,160"/>
          <polygon points="815,158 840,88 865,158"/><polygon points="824,126 840,76 856,126"/>
          <polygon points="895,160 918,102 941,160"/>
        </g>
        <rect y="156" width="1000" height="264" fill="url(#md-gnd)"/>
        <g opacity="0.22" stroke="#dff7d2" stroke-width="2.5" fill="none">
          <line x1="0" y1="256" x2="1000" y2="256"/>
          <ellipse cx="500" cy="256" rx="135" ry="28"/>
          <line x1="140" y1="420" x2="375" y2="156"/>
          <line x1="860" y1="420" x2="625" y2="156"/>
        </g>
      </svg>`;

    case 'volcano':
      return `<svg viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="vl-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1c0806"/>
            <stop offset="55%" stop-color="#5a180d"/>
            <stop offset="100%" stop-color="#d44d19"/>
          </linearGradient>
          <linearGradient id="vl-gnd" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#3c2623"/>
            <stop offset="45%" stop-color="#291d1c"/>
            <stop offset="100%" stop-color="#181111"/>
          </linearGradient>
          <radialGradient id="vl-glow" cx="0.5" cy="0.42" r="0.48">
            <stop offset="0%" stop-color="#ff9b42" stop-opacity="0.72"/>
            <stop offset="55%" stop-color="#ff4d1a" stop-opacity="0.28"/>
            <stop offset="100%" stop-color="#ff4d1a" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1000" height="175" fill="url(#vl-sky)"/>
        <rect width="1000" height="180" fill="url(#vl-glow)"/>
        <path d="M0 160 L95 78 L180 140 L285 50 L390 138 L500 70 L610 134 L725 46 L835 136 L930 70 L1000 128 L1000 175 L0 175 Z" fill="#2b1411"/>
        <path d="M0 166 L140 110 L245 150 L420 96 L570 146 L775 92 L910 144 L1000 122 L1000 178 L0 178 Z" fill="#1e0f0d"/>
        <rect y="152" width="1000" height="10" fill="#ff6624" opacity="0.82"/>
        <rect y="158" width="1000" height="262" fill="url(#vl-gnd)"/>
        <g stroke="#ff8236" stroke-width="2" opacity="0.42" fill="none">
          <ellipse cx="500" cy="256" rx="140" ry="28"/>
          <line x1="0" y1="256" x2="1000" y2="256"/>
        </g>
        <g fill="#ffbb66" opacity="0.75">
          <circle cx="140" cy="72" r="3"/><circle cx="290" cy="40" r="2.5"/><circle cx="460" cy="96" r="2.8"/>
          <circle cx="620" cy="50" r="2.2"/><circle cx="780" cy="80" r="3"/><circle cx="885" cy="38" r="2.4"/>
        </g>
      </svg>`;

    case 'glacier':
      return `<svg viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="gl-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0f2036"/>
            <stop offset="52%" stop-color="#21466b"/>
            <stop offset="100%" stop-color="#7ebad9"/>
          </linearGradient>
          <linearGradient id="gl-gnd" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#bfe2f5"/>
            <stop offset="45%" stop-color="#87bddb"/>
            <stop offset="100%" stop-color="#4e89ab"/>
          </linearGradient>
          <linearGradient id="gl-aur" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#5ff2cc" stop-opacity="0"/>
            <stop offset="35%" stop-color="#5ff2cc" stop-opacity="0.34"/>
            <stop offset="68%" stop-color="#7cbcff" stop-opacity="0.38"/>
            <stop offset="100%" stop-color="#b18cff" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="1000" height="175" fill="url(#gl-sky)"/>
        <path d="M40 56 Q290 0 520 52 Q760 100 960 20 L960 88 Q740 148 510 96 Q280 48 40 104 Z" fill="url(#gl-aur)"/>
        <path d="M0 162 L115 60 L220 144 L360 42 L485 144 L620 56 L765 136 L895 50 L1000 130 L1000 175 L0 175 Z" fill="#6b96b8"/>
        <path d="M115 60 L152 94 L120 88 L92 102 Z M360 42 L405 86 L366 80 L330 96 Z M620 56 L662 94 L624 88 L592 104 Z M895 50 L934 88 L898 82 L868 98 Z" fill="#eaf8ff"/>
        <g fill="#73dcff" opacity="0.68">
          <polygon points="82,158 98,108 116,158"/><polygon points="108,158 122,122 136,158"/>
          <polygon points="870,158 886,106 904,158"/><polygon points="896,158 912,120 926,158"/>
        </g>
        <rect y="156" width="1000" height="264" fill="url(#gl-gnd)"/>
        <g stroke="#f0fbff" stroke-width="2.4" opacity="0.5" fill="none">
          <ellipse cx="500" cy="256" rx="135" ry="28"/>
          <line x1="0" y1="256" x2="1000" y2="256"/>
        </g>
      </svg>`;

    case 'astral':
      return `<svg viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="as-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#050311"/>
            <stop offset="55%" stop-color="#140b33"/>
            <stop offset="100%" stop-color="#2c1759"/>
          </linearGradient>
          <linearGradient id="as-gnd" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2b214d"/>
            <stop offset="48%" stop-color="#1c1535"/>
            <stop offset="100%" stop-color="#100b21"/>
          </linearGradient>
          <radialGradient id="as-neb" cx="0.5" cy="0.24" r="0.46">
            <stop offset="0%" stop-color="#9e6bff" stop-opacity="0.45"/>
            <stop offset="55%" stop-color="#4e8cff" stop-opacity="0.16"/>
            <stop offset="100%" stop-color="#000" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="1000" height="175" fill="url(#as-sky)"/>
        <rect width="1000" height="175" fill="url(#as-neb)"/>
        <g fill="#fff" opacity="0.82">
          <circle cx="95" cy="22" r="1.6"/><circle cx="210" cy="48" r="2.1"/><circle cx="320" cy="18" r="1.4"/>
          <circle cx="430" cy="58" r="1.8"/><circle cx="575" cy="22" r="2"/><circle cx="690" cy="52" r="1.5"/>
          <circle cx="810" cy="26" r="2.2"/><circle cx="920" cy="72" r="1.6"/><circle cx="155" cy="104" r="1.5"/>
          <circle cx="855" cy="112" r="1.7"/><circle cx="360" cy="110" r="1.4"/><circle cx="650" cy="102" r="1.4"/>
        </g>
        <circle cx="500" cy="86" r="58" fill="none" stroke="#f4c96b" stroke-width="3" opacity="0.48"/>
        <circle cx="500" cy="86" r="76" fill="none" stroke="#7be0ff" stroke-width="1.8" opacity="0.34"/>
        <g fill="#9f78ff" opacity="0.72">
          <polygon points="88,124 104,64 120,124 104,146"/>
          <polygon points="880,124 896,64 912,124 896,146"/>
        </g>
        <rect y="154" width="1000" height="266" fill="url(#as-gnd)"/>
        <line x1="0" y1="155" x2="1000" y2="155" stroke="#f4c96b" stroke-width="3" opacity="0.72"/>
        <g stroke="#f4c96b" stroke-width="2" opacity="0.45" fill="none">
          <ellipse cx="500" cy="256" rx="142" ry="28"/>
          <line x1="0" y1="256" x2="1000" y2="256"/>
        </g>
      </svg>`;

    default:
      // Estadio Campeones (night stadium)
      return `<svg viewBox="0 0 1000 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="ch-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#070b18"/>
            <stop offset="58%" stop-color="#121e3a"/>
            <stop offset="100%" stop-color="#1d325a"/>
          </linearGradient>
          <linearGradient id="ch-gnd" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e2a45"/>
            <stop offset="48%" stop-color="#151d30"/>
            <stop offset="100%" stop-color="#0d111d"/>
          </linearGradient>
          <linearGradient id="ch-beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#a8e2ff" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#a8e2ff" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <rect width="1000" height="175" fill="url(#ch-sky)"/>
        <path d="M0 108 Q500 42 1000 108 L1000 175 L0 175 Z" fill="#101729"/>
        <g stroke="#4cc2ff" stroke-width="2" opacity="0.32" fill="none">
          <path d="M0 124 Q500 68 1000 124"/>
          <path d="M0 140 Q500 90 1000 140"/>
          <path d="M0 156 Q500 112 1000 156"/>
        </g>
        <polygon points="105,0 185,0 385,192 190,192" fill="url(#ch-beam)"/>
        <polygon points="895,0 815,0 615,192 810,192" fill="url(#ch-beam)"/>
        <rect y="154" width="1000" height="266" fill="url(#ch-gnd)"/>
        <line x1="0" y1="155" x2="1000" y2="155" stroke="#5cc9ff" stroke-width="2.6" opacity="0.65"/>
        <g stroke="#72d4ff" stroke-width="2.2" opacity="0.36" fill="none">
          <ellipse cx="500" cy="256" rx="142" ry="28"/>
          <line x1="0" y1="256" x2="1000" y2="256"/>
          <line x1="125" y1="420" x2="360" y2="155"/>
          <line x1="875" y1="420" x2="640" y2="155"/>
        </g>
      </svg>`;
  }
}
