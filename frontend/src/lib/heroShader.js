// Fluted-glass hero shader (WebGL1 / GLSL ES 1.00).
// Ribs run "\" at ~46deg (matching the Raycast reference frames).
// Per pixel: rib id/profile -> lens refraction of a traffic-light subject ->
// progressive centre-out reveal mask -> specular rims -> dusty film grain.

export const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAG = `
precision highp float;

uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform float uReveal;
uniform vec2 uMouse;
uniform vec3 uLamp;   // red, amber, green lamp levels 0..1
uniform vec3 uTint;   // active signal colour (0..1)

// rib direction (down-right) and its normal
const vec2 D = vec2(0.6967, -0.7174);
const vec2 N = vec2(0.7174, 0.6967);

const vec3 RED = vec3(1.0, 0.231, 0.231);
const vec3 AMB = vec3(1.0, 0.690, 0.125);
const vec3 GRN = vec3(0.133, 0.773, 0.369);

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float hash11(float x) { return fract(sin(x * 127.1) * 43758.5453); }

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

// One signal lens: dim glass disc + bezel + (when lit) core, halo and wide bloom.
vec3 lens(vec2 q, vec2 c, vec3 col, float L) {
  float dist = length(q - c);
  float disc = 1.0 - smoothstep(0.060, 0.068, dist);
  float core = disc * (0.40 + 0.60 * (1.0 - smoothstep(0.0, 0.068, dist)));
  float halo = exp(-dist * dist / 0.0105);
  float wide = exp(-dist / 0.30);
  float bezel = exp(-abs(dist - 0.080) * 210.0);
  vec3 o = col * disc * 0.05;
  o += col * L * (core * 1.5 + halo * 0.55 + wide * 0.30);
  o += vec3(0.20, 0.22, 0.27) * bezel * 0.35;
  return o;
}

// Architectural traffic light: dark metallic housing, stem, three lenses.
vec3 subject(vec2 q) {
  q -= vec2(0.0, 0.02);
  float sd = sdRoundBox(q, vec2(0.125, 0.315), 0.055);
  float body = 1.0 - smoothstep(-0.002, 0.004, sd);
  float rim = exp(-abs(sd) * 170.0);
  vec3 c = vec3(0.040, 0.046, 0.058) * body + vec3(0.30, 0.36, 0.46) * rim * 0.50;

  vec2 sq = q - vec2(0.0, -0.64);
  float sds = max(abs(sq.x) - 0.016, abs(sq.y) - 0.30);
  c += vec3(0.040, 0.046, 0.058) * (1.0 - smoothstep(-0.002, 0.004, sds));
  c += vec3(0.30, 0.36, 0.46) * exp(-abs(sds) * 170.0) * 0.35;

  c += lens(q, vec2(0.0, 0.185), RED, uLamp.x);
  c += lens(q, vec2(0.0, 0.0), AMB, uLamp.y);
  c += lens(q, vec2(0.0, -0.185), GRN, uLamp.z);
  return c;
}

// Light smeared along the rib direction from each lens (diagonal streak bundles).
vec3 lampStreak(float u2, float v, vec2 c, vec3 col, float L) {
  float lu = dot(c, N);
  float lv = dot(c, D);
  float a = (u2 - lu) / 0.060;
  float b = (v - lv) / 0.34;
  return col * L * exp(-a * a - b * b) * 0.85;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 p = (frag - 0.5 * uRes) / uRes.y;

  // parallax: glass layer and subject shift in opposite directions for depth
  vec2 pm = p + uMouse * vec2(0.012, 0.008);
  vec2 shift = -uMouse * vec2(0.022, 0.014);

  float pitch = 0.078;
  float u = dot(pm, N);
  float v = dot(pm, D);
  float coord = u / pitch + 0.5;
  float id = floor(coord);
  float t = coord - id;
  float ribC = id * pitch;
  float s = t * 2.0 - 1.0;
  float h = hash11(id + 11.0);

  // progressive reveal: centre ribs first, mask expands outward
  float ribDist = abs(id);
  float reach = uReveal * 15.5;
  float ribMask = 1.0 - smoothstep(reach - 3.2, reach, ribDist + h * 0.8);

  // finite fuzzy-ended beams that lengthen as the reveal proceeds
  float spread = 1.0 - clamp(ribDist / 16.0, 0.0, 1.0);
  float halfLen = (0.16 + 0.60 * spread + 0.10 * h) * (0.30 + 0.70 * uReveal);
  float vc = (h - 0.5) * 0.30;
  float lenMask = 1.0 - smoothstep(halfLen * 0.45, halfLen, abs(v - vc));

  // cylindrical lens refraction: each rib shows an inverted, magnified window
  float u2 = ribC + s * pitch * (-1.05);
  vec3 emis = vec3(0.0);
  for (int i = -1; i <= 1; i++) {
    float w = (i == 0) ? 0.5 : 0.25;
    vec2 q = (u2 + float(i) * 0.011) * N + v * D + shift;
    emis += w * subject(q);
  }

  vec3 streak =
      lampStreak(u2, v, vec2(0.0, 0.205), RED, uLamp.x) +
      lampStreak(u2, v, vec2(0.0, 0.020), AMB, uLamp.y) +
      lampStreak(u2, v, vec2(0.0, -0.165), GRN, uLamp.z);

  // inside-rib transmission band: dark trough at the left edge, soft body, fade before the rim
  float lightT = smoothstep(0.06, 0.38, t) * (1.0 - smoothstep(0.78, 0.97, t));

  // slow drifting light sweep across the ribs (ambient loop)
  float ambMask = 1.0 - smoothstep(0.30, 0.95, abs(v));
  float sweepC = sin(uTime * 0.22) * 7.0;
  float sx = (id - sweepC) / 4.5;
  float sweep = exp(-sx * sx);
  vec3 ambient = uTint * sweep * 0.20 *
      (0.55 + 0.45 * sin(v * 4.0 - uTime * 0.5 + h * 6.0)) *
      ambMask * smoothstep(0.45, 1.0, uReveal) * ribMask;

  vec3 lit = ((emis + streak) * lenMask * ribMask + ambient) * lightT;

  // film grain, dusty stippled edges on the light
  float fr = floor(uTime * 20.0);
  vec2 gp = floor(frag / (uDpr * 1.25));
  float g = hash21(gp + fr * vec2(37.0, 19.0));
  float lum = dot(lit, vec3(0.3333));
  float lumN = lum + (g - 0.5) * 0.22 * (1.0 - smoothstep(0.25, 0.9, lum));
  float keep = smoothstep(0.015, 0.09, lumN);
  lit *= keep * (0.88 + 0.24 * g);

  // hue-preserving tonemap
  float mx = max(max(lit.r, lit.g), lit.b);
  lit *= (1.0 - exp(-mx * 1.5)) / max(mx, 1e-4);

  // razor specular rim on the right edge of every rib
  float lumE = dot(emis + streak, vec3(0.3333)) * lenMask * ribMask;
  float rd = (t - 0.975) * 38.0;
  float rd2 = (t - 0.93) * 14.0;
  float rimLine = exp(-rd * rd) + 0.25 * exp(-rd2 * rd2);
  float rimLen = 1.0 - smoothstep(0.45, 1.05, abs(v - vc * 2.0));
  float rimAmt = (0.35 + 0.65 * ribMask) * rimLen * (0.45 + 0.9 * clamp(lumE * 1.6, 0.0, 1.0));
  vec3 rimCol = mix(vec3(0.42, 0.55, 0.95), uTint, 0.45);
  vec3 rim = rimCol * rimLine * rimAmt * 0.55;

  float vig = 1.0 - 0.5 * smoothstep(0.45, 1.15, length(p));

  vec3 col = vec3(0.027, 0.031, 0.039) + (lit + rim) * vig;
  col += (g - 0.5) * 0.014;
  gl_FragColor = vec4(col, 1.0);
}
`;
