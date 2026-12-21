// Original SVG artwork for this site, drawn in code (no stock, AI or third-party images; recorded on /about).
// Decorative only: every figure is aria-hidden and the words around it carry the meaning. Motion lives in
// styles.css (.art-*) and stops under prefers-reduced-motion. Gradient ids are unique per figure.

/** GovMed AI mark: a shield with a clinical cross, on the blue-to-violet field. */
export function Logo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id="gm-logo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3979C9" /><stop offset="1" stopColor="#8062D5" /></linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#gm-logo)" />
      <path d="M16 5.5 24.5 8.6V15.6C24.5 20.9 21 24.7 16 26.5 11 24.7 7.5 20.9 7.5 15.6V8.6Z" fill="#fff" opacity=".96" />
      <path d="M16 11.2v9.2M11.4 15.8h9.2" stroke="url(#gm-logo)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="16" cy="15.8" r="1.5" fill="#70CFE0" />
    </svg>
  );
}

const RIBS = [214, 238, 262, 286, 310, 334];
const SPINE = Array.from({ length: 24 }, (_, i) => 172 + i * 14);

/** Hero: a holographic torso with brain, lungs, heart and neural pathways, glass data panels and a small agent network. */
export function HeroAnatomy() {
  return (
    <svg className="art art-hero" viewBox="0 0 560 600" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gmh-stroke" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#70CFE0" /><stop offset=".55" stopColor="#3979C9" /><stop offset="1" stopColor="#8062D5" />
        </linearGradient>
        <radialGradient id="gmh-body" cx=".5" cy=".32" r=".7">
          <stop offset="0" stopColor="#BFE9F4" stopOpacity=".75" /><stop offset=".6" stopColor="#8FB4EA" stopOpacity=".32" /><stop offset="1" stopColor="#8062D5" stopOpacity=".08" />
        </radialGradient>
        <radialGradient id="gmh-aura" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#B9A6F5" stopOpacity=".55" /><stop offset=".55" stopColor="#70CFE0" stopOpacity=".18" /><stop offset="1" stopColor="#70CFE0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="gmh-heart" cx=".45" cy=".4" r=".6">
          <stop offset="0" stopColor="#F1E9FF" /><stop offset=".45" stopColor="#B49CF2" /><stop offset="1" stopColor="#8062D5" />
        </radialGradient>
        <radialGradient id="gmh-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#A58BEB" stopOpacity=".7" /><stop offset="1" stopColor="#A58BEB" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="gmh-lung" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9FDCEB" stopOpacity=".7" /><stop offset="1" stopColor="#8B76DD" stopOpacity=".45" />
        </linearGradient>
        <linearGradient id="gmh-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset=".72" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="gmh-mask"><rect width="560" height="600" fill="url(#gmh-fade)" /></mask>
      </defs>

      <circle cx="280" cy="300" r="270" fill="url(#gmh-aura)" />
      <g className="art-orbit">
        <ellipse cx="280" cy="350" rx="236" ry="60" fill="none" stroke="url(#gmh-stroke)" strokeWidth="1.4" opacity=".55" strokeDasharray="2 7" />
      </g>
      <g className="art-orbit art-orbit-rev">
        <ellipse cx="280" cy="300" rx="262" ry="78" fill="none" stroke="url(#gmh-stroke)" strokeWidth="1" opacity=".4" transform="rotate(-9 280 300)" />
      </g>

      <g mask="url(#gmh-mask)">
        <path className="art-body" fill="url(#gmh-body)" stroke="url(#gmh-stroke)" strokeWidth="1.8"
          d="M260 152C260 174 252 186 230 194C192 206 166 214 152 238C138 264 136 312 132 382L124 600H160L170 362C172 332 178 302 186 288C190 332 192 382 188 432C184 482 190 560 196 600H364C370 560 376 482 372 432C368 382 370 332 374 288C382 302 388 332 390 362L400 600H436L428 382C424 312 422 264 408 238C394 214 368 206 330 194C308 186 300 174 300 152Z" />
        <ellipse cx="280" cy="96" rx="50" ry="60" fill="url(#gmh-body)" stroke="url(#gmh-stroke)" strokeWidth="1.8" />

        {/* brain */}
        <path d="M246 96C238 70 258 50 280 54C302 50 324 66 316 92C322 110 304 124 290 120C284 128 272 128 268 120C252 124 240 112 246 96Z" fill="#DCD2FF" fillOpacity=".55" stroke="#8062D5" strokeWidth="1.4" />
        <path d="M256 80C264 72 272 78 270 88M292 72C300 70 308 78 302 88M258 104C266 98 276 104 274 112M288 100C296 96 306 102 302 112M280 56V118" fill="none" stroke="#5B8FD6" strokeWidth="1.3" strokeLinecap="round" />

        {/* neural pathways */}
        <path className="art-flow" d="M280 124V520M280 196C246 204 210 214 178 250M280 196C314 204 350 214 382 250" fill="none" stroke="#70CFE0" strokeWidth="1.6" strokeDasharray="4 8" strokeLinecap="round" />
        {SPINE.map((y) => <circle key={y} cx="280" cy={y} r="2.3" fill="#3979C9" opacity=".55" />)}
        {RIBS.map((y) => (
          <path key={y} d={`M280 ${y}C252 ${y - 6} 222 ${y + 2} 206 ${y + 20}M280 ${y}C308 ${y - 6} 338 ${y + 2} 354 ${y + 20}`} fill="none" stroke="#8FB4EA" strokeWidth="1.1" opacity=".7" />
        ))}

        {/* lungs and airway */}
        <path d="M268 250C240 236 212 252 206 290C200 330 204 380 222 396C240 410 262 396 266 370Z" fill="url(#gmh-lung)" stroke="#70CFE0" strokeWidth="1.3" />
        <path d="M292 250C320 236 348 252 354 290C360 330 356 380 338 396C320 410 298 396 294 370Z" fill="url(#gmh-lung)" stroke="#70CFE0" strokeWidth="1.3" />
        <path d="M280 206V246M280 246C272 262 258 272 244 292M280 246C288 262 302 272 316 292M252 280 236 300M248 286 252 316M308 280 324 300M312 286 308 316" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" opacity=".85" />

        {/* heart */}
        <circle className="art-pulse" cx="296" cy="336" r="46" fill="url(#gmh-glow)" />
        <path d="M296 320C306 308 326 314 324 332C322 348 302 358 296 366C290 358 270 348 268 334C266 318 286 310 296 320Z" fill="url(#gmh-heart)" stroke="#fff" strokeWidth="1.2" />
      </g>

      {/* agent network */}
      <g className="art-net" stroke="#3979C9" strokeWidth="1" opacity=".55" fill="none">
        <path d="M150 128 236 150M408 104 322 132M152 380 214 356M420 296 360 312M454 448 396 420" />
      </g>

      {/* glass data panels */}
      <g className="art-float art-f1">
        <rect className="art-panel" x="16" y="74" width="140" height="96" rx="14" />
        <circle cx="34" cy="92" r="4" fill="#8062D5" /><rect x="44" y="89" width="56" height="6" rx="3" className="art-line" />
        {[18, 30, 14, 36, 24, 28].map((h, i) => <rect key={i} x={32 + i * 18} y={156 - h} width="10" height={h} rx="3" fill={i % 2 ? '#70CFE0' : '#3979C9'} opacity=".8" />)}
      </g>
      <g className="art-float art-f2">
        <rect className="art-panel" x="398" y="40" width="148" height="104" rx="14" />
        <circle cx="416" cy="58" r="4" fill="#70CFE0" /><rect x="426" y="55" width="48" height="6" rx="3" className="art-line" />
        <polyline className="art-ecg" points="410,108 432,108 440,96 448,122 458,78 468,116 476,104 498,104 506,92 514,108 534,108" fill="none" stroke="#3979C9" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <g className="art-float art-f3">
        <rect className="art-panel" x="424" y="232" width="114" height="168" rx="14" />
        <path d="M456 248C500 268 456 292 500 312S456 356 500 376 456 392 476 396" fill="none" stroke="#8062D5" strokeWidth="2" strokeLinecap="round" />
        <path d="M500 248C456 268 500 292 456 312S500 356 456 376" fill="none" stroke="#70CFE0" strokeWidth="2" strokeLinecap="round" />
        {[258, 280, 302, 324, 346, 368].map((y) => <line key={y} x1="464" y1={y} x2="492" y2={y} stroke="#3979C9" strokeWidth="1.4" opacity=".5" />)}
      </g>
      <g className="art-float art-f4">
        <rect className="art-panel" x="20" y="330" width="138" height="104" rx="14" />
        <rect x="36" y="348" width="70" height="6" rx="3" className="art-line" />
        <rect x="36" y="362" width="96" height="5" rx="2.5" className="art-line art-line-soft" />
        <rect x="36" y="374" width="84" height="5" rx="2.5" className="art-line art-line-soft" />
        <g transform="rotate(-30 92 410)">
          <rect x="66" y="400" width="52" height="20" rx="10" fill="#B9A6F5" />
          <path d="M92 400H108A10 10 0 0 1 108 420H92Z" fill="#3979C9" />
        </g>
      </g>

      {/* molecule */}
      <g className="art-float art-f2" opacity=".9">
        <path d="M470 470 500 452M470 470 488 500" stroke="#8FB4EA" strokeWidth="2" />
        <circle cx="470" cy="470" r="10" fill="#8062D5" /><circle cx="500" cy="452" r="7" fill="#70CFE0" /><circle cx="488" cy="500" r="8" fill="#3979C9" />
      </g>
      {[[150, 128], [408, 104], [152, 380], [420, 296], [454, 448], [236, 150], [322, 132], [214, 356], [360, 312], [396, 420]].map(([x, y]) => (
        <circle key={`${x}-${y}`} className="art-node" cx={x} cy={y} r="3.5" fill="#fff" stroke="#3979C9" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

export function BrainArt() {
  return (
    <svg className="art" viewBox="0 0 240 180" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gmb-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9FDCEB" /><stop offset=".5" stopColor="#7FA6E6" /><stop offset="1" stopColor="#8062D5" /></linearGradient>
        <radialGradient id="gmb-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#B9A6F5" stopOpacity=".6" /><stop offset="1" stopColor="#B9A6F5" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="120" cy="88" r="88" fill="url(#gmb-glow)" />
      <ellipse className="art-orbit" cx="120" cy="96" rx="104" ry="26" fill="none" stroke="#3979C9" strokeWidth="1" strokeDasharray="2 6" opacity=".6" />
      <path d="M68 96C52 62 84 28 120 36C156 28 190 58 176 94C188 120 160 144 138 136C130 148 112 148 104 136C80 144 56 124 68 96Z" fill="url(#gmb-fill)" stroke="#fff" strokeWidth="2" />
      <path d="M88 74C98 62 112 70 108 84M132 60C146 56 158 68 150 82M86 110C98 100 112 108 108 120M132 104C146 98 160 108 152 122M120 40V134M98 92C108 88 116 94 114 102M140 86C150 84 156 92 152 100" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity=".85" />
      <path d="M118 140C120 152 126 160 136 166" fill="none" stroke="#7FA6E6" strokeWidth="5" strokeLinecap="round" />
      {[[48, 50], [196, 46], [204, 128], [36, 134]].map(([x, y]) => <circle key={x} className="art-node" cx={x} cy={y} r="4" fill="#fff" stroke="#8062D5" strokeWidth="1.5" />)}
      <path d="M48 50 76 66M196 46 168 62M204 128 176 116M36 134 66 118" stroke="#8062D5" strokeWidth="1" opacity=".5" />
    </svg>
  );
}

export function ShieldArt() {
  const shield = 'M60 8 104 24V60C104 90 86 110 60 122 34 110 16 90 16 60V24Z';
  return (
    <svg className="art" viewBox="0 0 200 150" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gms-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3979C9" /><stop offset="1" stopColor="#8062D5" /></linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={shield} transform={`translate(${16 + i * 16} ${18 - i * 3})`} fill={i === 4 ? 'url(#gms-fill)' : '#fff'} fillOpacity={i === 4 ? 1 : 0.35 + i * 0.1}
          stroke={i === 4 ? '#fff' : '#8FB4EA'} strokeWidth="1.5" className={i === 4 ? '' : 'art-layer'} />
      ))}
      <path d="M100 76 112 88 132 64" transform="translate(-2 -4)" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DocsArt() {
  return (
    <svg className="art" viewBox="0 0 220 150" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gmd-badge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3979C9" /><stop offset="1" stopColor="#8062D5" /></linearGradient>
      </defs>
      {[[-10, 30, 24], [-4, 62, 16], [3, 94, 10]].map(([r, x, y], i) => (
        <g key={x} className={`art-float art-f${i + 1}`}><g transform={`rotate(${r} ${x + 50} ${y + 60})`}>
          <rect className="art-panel" x={x} y={y} width="100" height="120" rx="12" />
          <rect x={x + 14} y={y + 18} width="44" height="7" rx="3.5" fill="#3979C9" opacity=".75" />
          {[36, 50, 64, 78].map((dy, j) => <rect key={dy} x={x + 14} y={y + dy} width={72 - j * 9} height="5" rx="2.5" className="art-line art-line-soft" />)}
        </g></g>
      ))}
      <circle cx="184" cy="112" r="18" fill="url(#gmd-badge)" />
      <path d="M184 103v18M175 112h18" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}

export function CapsuleArt() {
  return (
    <svg className="art" viewBox="0 0 220 150" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gmc-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D9CCFF" /><stop offset="1" stopColor="#8062D5" /></linearGradient>
        <linearGradient id="gmc-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B7E9F3" /><stop offset="1" stopColor="#3979C9" /></linearGradient>
        <radialGradient id="gmc-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#B9A6F5" stopOpacity=".55" /><stop offset="1" stopColor="#B9A6F5" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="112" cy="80" rx="100" ry="66" fill="url(#gmc-glow)" />
      <ellipse className="art-orbit" cx="112" cy="96" rx="92" ry="20" fill="none" stroke="#8062D5" strokeWidth="1" strokeDasharray="2 6" opacity=".6" />
      <g className="art-float art-f1"><g transform="rotate(-32 112 76)">
        <rect x="52" y="54" width="120" height="44" rx="22" fill="url(#gmc-b)" />
        <path d="M112 54H74A22 22 0 0 0 74 98H112Z" fill="url(#gmc-a)" />
        <rect x="64" y="61" width="96" height="7" rx="3.5" fill="#fff" opacity=".55" />
      </g></g>
    </svg>
  );
}

export function MicroscopeArt() {
  return (
    <svg className="art" viewBox="0 0 200 150" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gmm-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#70CFE0" /><stop offset="1" stopColor="#3979C9" /></linearGradient>
      </defs>
      <rect className="art-panel" x="14" y="22" width="78" height="100" rx="10" transform="rotate(-6 53 72)" />
      {[42, 56, 70, 84].map((y, i) => <rect key={y} x="26" y={y} width={52 - i * 7} height="5" rx="2.5" className="art-line art-line-soft" transform="rotate(-6 53 72)" />)}
      <path d="M104 132H176" stroke="#3979C9" strokeWidth="8" strokeLinecap="round" />
      <path d="M150 132C150 104 160 90 172 76" fill="none" stroke="#8FB4EA" strokeWidth="9" strokeLinecap="round" />
      <rect x="118" y="100" width="44" height="7" rx="3.5" fill="#8062D5" />
      <g transform="rotate(-28 140 54)">
        <rect x="128" y="18" width="22" height="66" rx="8" fill="url(#gmm-fill)" />
        <rect x="124" y="12" width="30" height="10" rx="4" fill="#8062D5" />
        <rect x="132" y="84" width="14" height="10" rx="3" fill="#3979C9" />
      </g>
      <circle className="art-pulse" cx="140" cy="100" r="8" fill="#70CFE0" opacity=".5" />
    </svg>
  );
}
