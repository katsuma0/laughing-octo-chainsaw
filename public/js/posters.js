import { svg } from './dom.js';

const I = '#2A1133', W = '#FFF6E9', P = '#FF7BAC', G = '#FFB31A', E = '#0B6E58';

const hand = (t) => `<g transform="${t}"><path d="M-54 -21H-34V21H-54Q-60 21 -60 15V-15Q-60 -21 -54 -21Z" fill="${G}"/><path d="M-36 -27H-6Q2 -27 2 -19V-15H34Q45 -15 45 -4.500Q45 6 34 6H2V19Q2 27 -6 27H-36Z" fill="${W}" stroke="${I}" stroke-width="6" stroke-linejoin="round"/><path d="M-18 -5H2M-18 9H2" stroke="${I}" stroke-width="5" stroke-linecap="round"/></g>`;
const cat = (body, line) => `<path d="M-46 -30L-42 -66L-16 -48Q0 -53 16 -48L42 -66L46 -30Q58 -8 48 18Q36 46 0 46Q-36 46 -48 18Q-58 -8 -46 -30Z" fill="${body}"/><circle cx="-20" cy="-10" r="7" fill="${line}"/><circle cx="20" cy="-10" r="7" fill="${line}"/><path d="M-7 6H7L0 14Z" fill="${line}"/><path d="M0 14Q-2 24 -14 23M0 14Q2 24 14 23M-34 6L-58 2M-34 14L-56 20M34 6L58 2M34 14L56 20" stroke="${line}" stroke-width="5" stroke-linecap="round" fill="none"/>`;

// One flat picture per game. Parts marked class="m1".."m3" get gentle motion from the stylesheet.
const ART = {
  backtalk: `
    <g class="m1"><path d="M22 30H118Q134 30 134 46V96Q134 112 118 112H70L42 138V112H22Q8 112 8 98V46Q8 30 22 30Z" fill="${W}"/>
      <path d="M36 58H106Q104 96 71 96Q38 96 36 58Z" fill="${I}"/><path d="M42 58H100V66H42Z" fill="${W}"/></g>
    <g class="m2"><path d="M96 92H178Q192 92 192 106V152Q192 166 178 166H164V190L138 166H96Q82 166 82 152V106Q82 92 96 92Z" fill="${G}"/>
      <circle cx="116" cy="118" r="7" fill="${I}"/><circle cx="158" cy="118" r="7" fill="${I}"/>
      <path d="M112 138H162" stroke="${I}" stroke-width="7" stroke-linecap="round"/><path d="M134 139H156V148Q156 159 145 159Q134 159 134 148Z" fill="${P}" stroke="${I}" stroke-width="5"/></g>`,
  baldfaced: `
    <path d="M30 200Q34 158 82 158Q130 158 134 200Z" fill="${E}"/><rect x="64" y="136" width="36" height="34" fill="${W}"/>
    <path d="M82 18C124 18 136 54 134 92C132 130 108 150 82 150C56 150 32 130 30 92C28 54 40 18 82 18Z" fill="${W}"/>
    <g class="m3"><path d="M94 84H176Q188 84 188 95Q188 106 176 106H94Z" fill="${P}"/></g>
    <circle cx="68" cy="78" r="8" fill="${I}"/><circle cx="110" cy="74" r="8" fill="${I}"/>
    <path d="M54 58L78 62M100 60L122 50" stroke="${I}" stroke-width="7" stroke-linecap="round"/>
    <path d="M66 124Q86 134 104 120" stroke="${I}" stroke-width="7" stroke-linecap="round" fill="none"/>`,
  wetpaint: `
    <path d="M0 22H200V70H188V104A9 9 0 0 1 170 104V76Q170 70 164 70H146V84A9 9 0 0 1 128 84V70H58Q52 70 52 78V140A11 11 0 0 1 30 140V78Q30 70 24 70V92A8 8 0 0 1 8 92V70H0Z" fill="${P}"/>
    <g transform="translate(122 118) rotate(-36)"><g class="m2">
      <path d="M-13 20H13L10 78Q0 100 -10 78Z" fill="${G}"/><path d="M-20 -8H20V24H-20Z" fill="${I}"/>
      <path d="M-20 -8H20Q27 -40 12 -58Q5 -68 -3 -76Q-7 -60 -16 -50Q-27 -36 -20 -8Z" fill="${W}"/>
      <path d="M-22.5 -28Q-11 -20 0 -28Q11 -36 22.5 -26Q23 -45 12 -58Q5 -68 -3 -76Q-7 -60 -16 -50Q-23 -41 -22.5 -28Z" fill="${P}"/></g></g>`,
  knowitall: `
    <g class="m1"><path d="M100 16C142 16 164 46 164 78C164 106 142 116 138 146H62C58 116 36 106 36 78C36 46 58 16 100 16Z" fill="${G}"/>
    <path d="M64 154H136V166H64ZM70 172H130Q128 190 100 190Q72 190 70 172Z" fill="${W}"/>
    <circle cx="74" cy="82" r="21" fill="${W}" stroke="${I}" stroke-width="8"/><circle cx="126" cy="82" r="21" fill="${W}" stroke="${I}" stroke-width="8"/>
    <path d="M95 80Q100 74 105 80" stroke="${I}" stroke-width="8" fill="none"/><circle cx="80" cy="80" r="7" fill="${I}"/><circle cx="132" cy="80" r="7" fill="${I}"/>
    <path d="M86 122Q102 132 116 118" stroke="${I}" stroke-width="7" stroke-linecap="round" fill="none"/></g>`,
  samebrain: `
    <g class="m1"><circle cx="68" cy="100" r="58" fill="${W}"/></g><g class="m2"><circle cx="132" cy="100" r="58" fill="${G}"/></g>
    <path d="M100 51.6A58 58 0 0 1 100 148.4A58 58 0 0 1 100 51.6Z" fill="${E}"/>
    <circle cx="48" cy="92" r="8" fill="${I}"/><circle cx="152" cy="92" r="8" fill="${I}"/>
    <path d="M36 116Q48 128 60 116M140 116Q152 128 164 116" stroke="${I}" stroke-width="7" stroke-linecap="round" fill="none"/>
    <path d="M104 74L88 104H100L94 130L114 96H102Z" fill="${G}"/>`,
  butterfingers: `
    <path d="M10 150H190Q184 176 160 176H40Q16 176 10 150Z" fill="${E}"/>
    <path d="M30 108L52 90H172L156 108Z" fill="${P}"/><path d="M30 108H156V150H30Z" fill="${W}"/><path d="M156 108L172 90V136L156 150Z" fill="${I}"/>
    <g class="m1"><path d="M68 20Q68 0 88 0H100Q120 0 120 20V84Q120 104 94 104Q68 104 68 84Z" fill="${P}"/><path d="M78 68Q94 60 110 68V82Q108 94 94 94Q80 94 78 82Z" fill="${W}"/></g>
    <path d="M44 60L56 74M36 86L20 78M144 60L134 72" stroke="${I}" stroke-width="7" stroke-linecap="round"/>`,
  artfraud: `
    <path d="M100 6L62 38M100 6L138 38" stroke="${I}" stroke-width="6"/>
    <path d="M20 34H180V192H20Z" fill="${I}"/><path d="M37 51H163V175H37Z" fill="${P}"/>
    <path d="M52 175Q44 138 58 112Q74 84 108 90Q146 98 146 134Q146 156 152 175Z" fill="${W}"/>
    <path d="M52 104Q50 70 92 66Q138 62 146 98Q120 88 96 92Q70 96 52 104Z" fill="${E}"/><path d="M95 68L98 54" stroke="${E}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="82" cy="120" r="9" fill="${I}"/><circle cx="116" cy="116" r="5.5" fill="${I}"/>
    <g class="m2"><path d="M102 138Q92 128 80 138Q70 148 60 138Q64 158 84 154Q96 152 102 144Q112 150 124 146Q140 140 138 122Q130 134 120 130Q108 126 102 138Z" fill="${I}"/></g>`,
  ballpark: `
    <path d="M14 160H186" stroke="${W}" stroke-width="10" stroke-linecap="round"/>
    <path d="M30 148V172M65 148V172M100 148V172M170 148V172" stroke="${W}" stroke-width="8" stroke-linecap="round"/>
    <path d="M135 172V96" stroke="${I}" stroke-width="9" stroke-linecap="round"/><path d="M135 92L182 110L135 128Z" fill="${G}"/>
    <g class="m1"><circle cx="66" cy="72" r="46" fill="${W}"/><path d="M36 38Q60 70 38 108M96 38Q72 70 94 108" stroke="${P}" stroke-width="7" fill="none"/>
    <path d="M42 58L54 54M45 76H57M43 92L55 95M90 58L78 54M87 76H75M89 92L77 95" stroke="${P}" stroke-width="5" stroke-linecap="round"/></g>
    <path d="M124 38Q142 44 150 62M128 18Q158 26 168 54" stroke="${P}" stroke-width="7" stroke-linecap="round" fill="none"/>`,
  oddduck: `
    <g class="m1"><path d="M30 104Q12 84 24 74Q44 98 74 94Q66 82 66 64A38 38 0 0 1 142 64Q142 82 132 94Q168 106 166 136Q164 170 120 170H76Q30 170 26 130Q26 114 30 104Z" fill="${G}"/>
      <path d="M134 60Q164 54 176 68Q168 84 136 80Z" fill="${W}"/><path d="M82 48H146V56Q146 70 132 70Q120 70 117 58H111Q108 70 96 70Q82 70 82 56Z" fill="${I}"/>
      <path d="M62 122Q88 112 116 124Q108 152 82 150Q64 146 62 122Z" fill="${W}"/></g>
    <path d="M0 158Q17 144 33 158T67 158T100 158T133 158T167 158T200 158V200H0Z" fill="${E}"/>`,
  popquiz: `
    <g class="m1"><path d="M92 8C132 8 156 38 156 74C156 112 122 140 100 146L108 162H78L86 146C62 140 28 112 28 74C28 38 52 8 92 8Z" fill="${G}"/>
      <path d="M56 62Q60 36 82 28" stroke="${W}" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="76" cy="78" r="8" fill="${I}"/><circle cx="112" cy="78" r="8" fill="${I}"/><circle cx="94" cy="104" r="10" fill="${I}"/></g>
    <path d="M93 162Q100 178 92 200" stroke="${I}" stroke-width="6" fill="none"/>
    <g class="m2"><path d="M134 136L196 118L188 126L134 144Z" fill="${W}"/><path d="M134 136L196 118" stroke="${I}" stroke-width="7" stroke-linecap="round"/><circle cx="192" cy="120" r="8" fill="${E}"/></g>`,
  shortfuse: `
    <g class="m1"><path d="M116 44L128 26Q138 10 158 18" stroke="${I}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M94 46L132 30L146 60L112 76Z" fill="${I}"/><circle cx="86" cy="122" r="70" fill="${I}"/>
      <path d="M34 110Q40 80 66 68" stroke="${W}" stroke-width="9" stroke-linecap="round" fill="none"/>
      <path d="M60 104V146H82M60 104H82M60 124H78M96 146V104H108Q120 104 120 115Q120 126 108 126H96M108 126L122 146" stroke="${G}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>
    <g class="m2"><path d="M168 2L173 13L185 10L180 21L190 28L178 32L180 44L170 37L160 44L161 32L149 28L159 21L154 10L166 13Z" fill="${P}"/></g>`,
  digdeep: `
    <path d="M0 56H200V200H0Z" fill="${I}"/><path d="M0 104H200V200H0Z" fill="${E}"/><path d="M0 56H200V66H0Z" fill="${E}"/>
    <path d="M66 56H134V152Q134 166 120 166H80Q66 166 66 152Z" fill="${W}"/>
    <g class="m1"><path d="M100 96C122 96 128 114 126 134C126 152 114 158 100 158C86 158 74 152 74 134C72 114 78 96 100 96Z" fill="${P}"/><circle cx="91" cy="124" r="5" fill="${I}"/><circle cx="109" cy="124" r="5" fill="${I}"/><path d="M92 138Q100 145 108 138" stroke="${I}" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path d="M72 108Q74 84 100 84Q126 84 128 108Z" fill="${G}"/><circle cx="100" cy="96" r="7" fill="${W}"/></g>
    <g class="m2"><path d="M150 4L158 12L132 46L124 40Z" fill="${P}"/><path d="M108 40Q118 30 130 36L136 44Q136 58 120 66Q106 58 108 40Z" fill="${I}"/></g>
    <path d="M26 128L36 116L46 128L36 142ZM160 150L168 140L176 150L168 162Z" fill="${G}"/><circle cx="24" cy="88" r="6" fill="${P}"/><circle cx="168" cy="84" r="8" fill="${P}"/>`,
  fingerpointing: `
    <g class="m1"><circle cx="100" cy="122" r="37" fill="${P}" stroke="${I}" stroke-width="7"/><circle cx="87" cy="114" r="5.5" fill="${I}"/><circle cx="113" cy="114" r="5.5" fill="${I}"/><path d="M88 138Q100 128 112 138" stroke="${I}" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M80 101L92 105M120 101L108 105" stroke="${I}" stroke-width="5" stroke-linecap="round"/></g>
    <g class="m2">${hand('translate(20 122) scale(.88)')}</g><g class="m2">${hand('translate(180 122) scale(-.88 .88)')}</g><g class="m1">${hand('translate(100 42) rotate(90) scale(.88)')}</g>`,
  toughcall: `
    <g class="m1"><path d="M100 18A82 82 0 0 0 100 182Z" fill="${P}"/><path d="M100 18A82 82 0 0 1 100 182Z" fill="${E}"/><path d="M100 18V182" stroke="${I}" stroke-width="8"/>
    <path d="M48 88Q61 68 74 88" stroke="${I}" stroke-width="9" stroke-linecap="round" fill="none"/><circle cx="138" cy="88" r="9" fill="${W}"/><path d="M124 66L152 74" stroke="${W}" stroke-width="8" stroke-linecap="round"/>
    <path d="M50 122Q66 148 96 146" stroke="${I}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M106 146Q136 122 152 144" stroke="${W}" stroke-width="9" stroke-linecap="round" fill="none"/></g>`,
  pantsonfire: `
    <g class="m2"><path d="M40 96C44 66 20 62 30 26C46 38 52 52 52 64C62 48 60 28 72 8C92 26 88 48 90 60C98 46 96 32 108 18C124 36 116 54 120 66C130 54 130 40 138 28C158 52 152 76 162 96Z" fill="${G}"/><path d="M62 96C62 78 72 74 74 58C86 68 86 76 90 84C98 74 98 68 104 60C114 72 116 80 118 86C124 80 126 76 128 70C138 80 138 88 140 96Z" fill="${W}"/></g>
    <g class="m1"><path d="M38 88H162L176 188Q148 198 122 188L104 128H96L78 188Q52 198 24 188Z" fill="${E}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/><path d="M38 88H162L166 110H34Z" fill="${I}"/><rect x="88" y="88" width="24" height="22" rx="4" fill="${G}"/><path d="M54 126Q62 138 78 134M146 126Q138 138 122 134" stroke="${W}" stroke-width="6" stroke-linecap="round" fill="none"/></g>`,
  peckingorder: `
    <path d="M8 146H70V200H8Z" fill="${P}"/><path d="M130 162H192V200H130Z" fill="${E}"/><path d="M66 116H134V200H66Z" fill="${I}"/>
    <path d="M92 144L104 136V176" stroke="${G}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <g class="m1"><path d="M82 26Q80 12 90 12Q94 2 102 10Q112 4 114 16Q122 18 116 28Z" fill="${P}"/><path d="M100 20Q126 20 126 48L132 74Q134 112 100 112Q62 112 62 82Q62 66 72 62Q76 20 100 20Z" fill="${W}"/><path d="M124 46L144 54L124 62Z" fill="${E}"/><circle cx="108" cy="44" r="6" fill="${I}"/><path d="M76 80Q90 70 106 82Q98 98 84 96Q74 92 76 80Z" fill="${I}"/></g>
    <g class="m2"><circle cx="38" cy="120" r="26" fill="${W}"/><path d="M58 114L72 120L58 126Z" fill="${E}"/><circle cx="46" cy="114" r="5" fill="${I}"/></g>
    <g class="m1"><circle cx="160" cy="140" r="22" fill="${W}"/><path d="M144 134L130 140L144 146Z" fill="${E}"/><circle cx="154" cy="135" r="4.500" fill="${I}"/></g>`,
  slidingscale: `
    <path d="M100 116L138 184H62Z" fill="${I}" stroke="${I}" stroke-width="10" stroke-linejoin="round"/>
    <g class="m1"><g transform="rotate(-12 100 112)"><rect x="2" y="100" width="196" height="24" rx="10" fill="${W}"/><path d="M24 100V112M50 100V112M76 100V112M124 100V112M150 100V112M176 100V112" stroke="${I}" stroke-width="5"/>
      <circle cx="48" cy="66" r="34" fill="${G}"/><circle cx="38" cy="58" r="5.500" fill="${I}"/><circle cx="60" cy="58" r="5.500" fill="${I}"/><path d="M36 74Q48 88 60 74" stroke="${I}" stroke-width="6" stroke-linecap="round" fill="none"/>
      <rect x="146" y="58" width="42" height="42" rx="8" fill="${P}"/></g></g>`,
  letterrip: `
    <g class="m1"><path d="M22 22H96L84 44L104 66L82 90L102 112L82 136L100 158L88 182H22Q14 182 14 174V30Q14 22 22 22Z" fill="${W}" transform="rotate(-8 60 100)"/></g>
    <g class="m2"><path d="M110 22H178Q186 22 186 30V174Q186 182 178 182H102L114 158L96 136L116 112L96 90L118 66L98 44Z" fill="${W}" transform="rotate(8 140 100)"/></g>
    <path d="M34 156L70 62L78 84M52 116H80" stroke="${I}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M136 66L166 156M124 118H152" stroke="${I}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M92 6L98 18M110 4L106 16M124 12L114 22" stroke="${G}" stroke-width="7" stroke-linecap="round"/>`,
  copycat: `
    <g class="m2"><g transform="translate(128 82) rotate(8)">${cat(E, W)}</g></g>
    <g class="m1"><g transform="translate(74 122) rotate(-6) scale(1.120)">${cat(G, I)}</g></g>
    <path d="M150 154L186 150L190 186L154 190Z" fill="${W}"/><path d="M160 166L180 164M161 176L175 174.500" stroke="${I}" stroke-width="5" stroke-linecap="round"/>`,
  squareeyes: `
    <path d="M100 42L64 10M100 42L136 10" stroke="${I}" stroke-width="7" stroke-linecap="round"/><circle cx="64" cy="10" r="8" fill="${P}"/><circle cx="136" cy="10" r="8" fill="${P}"/>
    <path d="M52 164L42 192M148 164L158 192" stroke="${I}" stroke-width="11" stroke-linecap="round"/>
    <g class="m1"><rect x="12" y="38" width="176" height="134" rx="26" fill="${I}"/><rect x="26" y="52" width="148" height="106" rx="14" fill="${E}"/>
      <path d="M42 68H88V114H42ZM112 68H158V114H112Z" fill="${W}"/><path d="M58 84H78V104H58ZM128 84H148V104H128Z" fill="${I}"/>
      <path d="M70 126H80V136H120V126H130V146H70Z" fill="${G}"/></g>`,
  goldfish: `
    <path d="M56 42H144V54Q182 74 182 120Q182 170 134 186H66Q18 170 18 120Q18 74 56 54Z" fill="${W}"/><path d="M31 92H169Q174 104 174 120Q174 164 130 178H70Q26 164 26 120Q26 104 31 92Z" fill="${P}"/><path d="M50 36H150V48H50Z" fill="${I}"/>
    <g class="m1"><path d="M134 134Q152 112 166 110Q160 134 166 158Q152 154 134 134Z" fill="${G}" stroke="${I}" stroke-width="6" stroke-linejoin="round"/><path d="M46 134Q58 104 94 104Q124 104 142 134Q124 162 94 162Q58 162 46 134Z" fill="${G}" stroke="${I}" stroke-width="6" stroke-linejoin="round"/><path d="M84 105Q98 88 114 109" fill="${G}" stroke="${I}" stroke-width="6" stroke-linejoin="round"/>
      <circle cx="72" cy="126" r="11" fill="${W}"/><circle cx="69" cy="124" r="5" fill="${I}"/><path d="M58 145Q64 141 70 145M98 122Q108 134 98 146" stroke="${I}" stroke-width="5" stroke-linecap="round" fill="none"/></g>
    <g class="m2"><circle cx="44" cy="106" r="6" fill="${W}"/><circle cx="56" cy="84" r="4" fill="${P}"/></g><path d="M88 14Q88 4 98 4Q110 4 108 14Q106 20 98 22V26M98 33V34" stroke="${I}" stroke-width="7" stroke-linecap="round" fill="none"/>`,
  crossedwires: `
    <path d="M56 134C104 128 40 62 92 54C150 46 172 130 118 142C66 154 58 92 100 92C134 92 118 66 138 62" stroke="${I}" stroke-width="7" stroke-linecap="round" fill="none"/>
    <g class="m1"><g transform="translate(40 146) rotate(-24)"><rect x="-28" y="-38" width="56" height="76" rx="8" fill="${W}"/><path d="M-28 -24H28V-14H-28ZM-28 14H28V24H-28Z" fill="${G}"/><circle cx="-10" cy="-2" r="5" fill="${I}"/><circle cx="12" cy="-2" r="5" fill="${I}"/></g></g>
    <g class="m2"><g transform="translate(158 54) rotate(-22)"><rect x="-28" y="-38" width="56" height="76" rx="8" fill="${E}"/><path d="M-28 -24H28V-14H-28ZM-28 14H28V24H-28Z" fill="${G}"/><circle cx="-12" cy="-2" r="5" fill="${W}"/><circle cx="10" cy="-2" r="5" fill="${W}"/></g></g>
    <path d="M58 24L64 36M78 14L78 28M38 40L50 48" stroke="${W}" stroke-width="7" stroke-linecap="round"/>`,
  farflung: `
    <circle cx="96" cy="112" r="80" fill="${E}"/><path d="M36 62Q60 40 92 38Q100 50 88 60Q70 60 72 74Q88 84 78 100Q60 104 52 120Q36 116 22 100Q24 78 36 62ZM112 96Q136 84 160 92Q172 106 168 132Q156 162 132 172Q116 160 122 142Q106 130 112 96ZM50 140Q66 138 76 152Q78 170 66 178Q50 170 42 156Z" fill="${W}"/>
    <path d="M58 128Q92 60 138 104" stroke="${I}" stroke-width="6" stroke-dasharray="2 13" stroke-linecap="round" fill="none"/>
    <g class="m2"><path d="M140 104L112 58A34 34 0 1 1 168 58Z" fill="${G}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/><circle cx="140" cy="40" r="13" fill="${I}"/></g>
    <circle cx="58" cy="128" r="9" fill="${I}"/>`,
  lipservice: `
    <rect x="24" y="86" width="152" height="92" rx="14" fill="${I}"/><path d="M40 118H160M40 142H120" stroke="${W}" stroke-width="8" stroke-linecap="round"/><path d="M134 142H160" stroke="${P}" stroke-width="8" stroke-linecap="round"/>
    <g class="m2" style="transform-origin:30px 82px"><rect x="22" y="58" width="156" height="30" rx="8" fill="${W}" stroke="${I}" stroke-width="7"/><path d="M48 58L36 88M84 58L72 88M120 58L108 88M156 58L144 88" stroke="${I}" stroke-width="13"/></g>
    <g class="m1"><path d="M58 14H142Q158 14 158 28Q158 43 142 43H112L100 55L88 43H58Q42 43 42 28Q42 14 58 14Z" fill="${G}" stroke="${I}" stroke-width="7" stroke-linejoin="round"/><g fill="${I}"><circle cx="80" cy="28" r="5"/><circle cx="100" cy="28" r="5"/><circle cx="120" cy="28" r="5"/></g></g>`,
  elbowroom: `
    <path d="M14 120Q14 96 60 92H140Q186 96 186 120V136Q186 164 140 168H60Q14 164 14 136Z" fill="${I}"/><rect x="14" y="78" width="172" height="74" rx="36" fill="${G}" stroke="${I}" stroke-width="7"/>
    <g fill="${I}"><circle cx="52" cy="132" r="4"/><circle cx="100" cy="136" r="4"/><circle cx="148" cy="132" r="4"/></g>
    <g class="m1"><rect x="36" y="52" width="52" height="58" rx="20" fill="${P}" stroke="${I}" stroke-width="7"/><circle cx="58" cy="76" r="4.500" fill="${I}"/><circle cx="76" cy="76" r="4.500" fill="${I}"/><path d="M59 90Q67 98 76 90" stroke="${I}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M86 86H110" stroke="${I}" stroke-width="9"/><rect x="104" y="73" width="25" height="25" rx="9" fill="${W}" stroke="${I}" stroke-width="6"/></g>
    <g class="m2"><g transform="rotate(24 154 58)"><rect x="130" y="28" width="50" height="58" rx="18" fill="${W}" stroke="${I}" stroke-width="7"/><path d="M145 48L154 54M174 48L165 54" stroke="${I}" stroke-width="5" stroke-linecap="round"/><ellipse cx="160" cy="68" rx="6" ry="7" fill="${I}"/></g></g>`,
  blowncover: `
    <path d="M60 60H140V112H60Z" fill="${G}"/>
    <g class="m1"><path d="M58 50Q54 8 80 12Q100 22 120 12Q146 8 142 50Z" fill="${I}"/><path d="M57 38H143L144 52H56Z" fill="${P}"/><path d="M18 58Q100 38 182 58Q178 76 100 74Q22 76 18 58Z" fill="${I}"/></g>
    <g class="m3"><path d="M100 98L186 88V188L100 198L14 188V88Z" fill="${W}"/><path d="M100 98V198" stroke="${I}" stroke-width="5"/>
      <path d="M28 100L86 107V120L28 113ZM114 107L172 100V113L114 120Z" fill="${I}"/><path d="M28 160L86 167M28 174L86 181M114 167L172 160M114 181L172 174" stroke="${I}" stroke-width="5" stroke-linecap="round"/></g>
    <circle cx="66" cy="138" r="17" fill="${I}"/><circle cx="134" cy="138" r="17" fill="${I}"/><circle cx="70" cy="138" r="9" fill="${W}"/><circle cx="138" cy="138" r="9" fill="${W}"/><circle cx="73" cy="138" r="4" fill="${I}"/><circle cx="141" cy="138" r="4" fill="${I}"/>`,
};

export const poster = (id) => svg(`<svg class="poster" viewBox="0 0 200 200" aria-hidden="true">${ART[id] || ''}</svg>`);
