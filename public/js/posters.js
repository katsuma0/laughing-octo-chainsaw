import { svg } from './dom.js';

const I = '#2A1133', W = '#FFF6E9', P = '#FF7BAC', G = '#FFB31A', E = '#0B6E58';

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
};

export const poster = (id) => svg(`<svg class="poster" viewBox="0 0 200 200" aria-hidden="true">${ART[id] || ''}</svg>`);
