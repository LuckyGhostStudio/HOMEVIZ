// A notional high-floor outlook. Coordinates +z south, y above eye.
// Bake a cylindrical neighbourhood with staggered blocks, a planted garden,
// haze and foothills so there is no per-frame procedural sky cost on phones.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
using namespace std;
struct RGB {
  float r, g, b;
  RGB operator+(RGB c) const { return {r + c.r, g + c.g, b + c.b}; }
  RGB operator*(float t) const { return {r * t, g * t, b * t}; }
};
float fract(float a) { return a - floor(a); }
float cellNoise(int x, int y) {
  unsigned n = (unsigned)x * 374761393u + (unsigned)y * 668265263u;
  n = (n ^ (n >> 13)) * 1274126177u;
  return (n ^ (n >> 16)) * 2.3283064e-10f;
}
float noise(float x, float y) {
  int i = floorf(x), j = floorf(y);
  float a = x - i, b = y - j;
  return (cellNoise(i, j) * (1 - a) + cellNoise(i + 1, j) * a) * (1 - b) +
         (cellNoise(i, j + 1) * (1 - a) + cellNoise(i + 1, j + 1) * a) * b;
}
float f(float x, float y) {
  return .51f * noise(x, y) + .27f * noise(2.1 * x, 2.1 * y) + .14f * noise(4 * x, 4 * y) +
         .08f * noise(8 * x, 8 * y);
}
RGB mix(RGB a, RGB b, float t) { return a * (1 - t) + b * t; }
struct Building {
  float x, z, w, d, h;
};
vector<Building> blocks;
const RGB haze{218, 229, 236};
RGB facade(float u, float y, float h, float k, bool side) {
  float X = fract(u / 3.3), Y = fract(y / 3);
  float a = cellNoise(floor(u / 3.3), floor(y / 3)),
        b = cellNoise(floor(u / 3.3 * 3), floor(y / 3));
  RGB stone = mix({217, 208, 187}, {190, 187, 181}, k);
  RGB glass = mix({61, 72, 80}, {126, 148, 157}, a);
  if (a > .66)
    glass = mix(glass, {209, 204, 185}, b * .85);
  RGB c = stone;
  if (h - y < 1.2)
    c = stone * .87;
  else if (X < .073 || X > .95)
    c = stone * .74;
  else if (Y < .09 || Y > .96)
    c = stone * .89;
  else if (X < .24)
    c = RGB{94, 98, 99} * (Y < .59 ? .9f : .66f);
  else if (Y < .22)
    c = stone * .83;
  else if (Y < .89) {
    c = glass * (.68 + .25 * Y + .16 * b);
    if (fract(X * 5) < .064 || abs(Y - .5) < .019)
      c = c * .51;
    if (Y < .45)
      c = c * .79;
    if (Y > .83 || X < .31)
      c = c * .78;
  }
  if (Y > .91 && Y < .94)
    c = c * .55;
  return c * (side ? .69f : 1.f);
}
RGB shade(float angle, float elevation) {
  float x = sin(angle), z = -cos(angle), y = tan(elevation);
  if (y > .55)
    return mix({163, 198, 226}, {115, 162, 210}, min(1.f, (y - .55f) * .6f));
  float depth = 1e6;
  RGB c = mix(haze, {163, 198, 226}, clamp(y * 1.82f, 0.f, 1.f));
  float cloud = f(x * 8, z * 9 + y * 5);
  c = mix(c, {252, 248, 243},
          clamp((cloud - .46f) * 1.5f, 0.f, .69f) * clamp(6.f * (.55f - y), 0.f, 1.f));
  for (int i = 0; i < 4; i++) {
    float m = f(x * 5 + 15 * i, z * 6 + 10 * i) * .107f + f(x * 50, z * 50) * .014f - .023f * i;
    if (y < m)
      c = mix(RGB{119, 150, 161}, haze, .79f - .126f * i);
  }
  if (y < 0) {
    depth = -38 / y;
    float X = x * depth, Z = z * depth;
    float q = abs(Z + sin(X * .036f) * 9), r = abs(X + sin(Z * .08f) * 4);
    float grass = f(X * .16, Z * .16), t = f(X * 2, Z * 2);
    float path = abs(q - 18 - .15 * r);
    c = RGB{115, 139, 76} * (.5 + grass * .7 + t * .28);
    if (path < 2 || r < 1.5)
      c = RGB{194, 185, 158} * (.8 + t * .2);
    if (abs(q - 41) < 5)
      c = RGB{95, 103, 105} * (abs(q - 41) > 4 ? 1.5 : 1.);
    else if (path > 1.8 && r > 1.6) {
      float a = X / 5.f, b = Z / 5.f;
      for (int i = floor(a) - 1; i <= floor(a) + 1; i++)
        for (int j = floor(b) - 1; j <= floor(b) + 1; j++) {
          float k = cellNoise(i, j);
          float dx = a - i - k, dz = b - j - cellNoise(i + 18, j + 3);
          float d = dx * dx + dz * dz;
          if (d < .3 * k + .12 * t && k > .14)
            c = mix({45, 82, 56}, {157, 169, 76}, cellNoise(j, i)) *
                (.51 + .59 * t - .36 * dx - .17 * dz + .44 * (k - d));
        }
    }
    c = mix(c, haze, 1 - exp(-depth * .0035f));
  }
  for (auto &b : blocks) {
    float ax = (b.x - b.w) / x, bx = (b.x + b.w) / x, az = (b.z - b.d) / z, bz = (b.z + b.d) / z;
    if (x < 0)
      swap(ax, bx);
    if (z < 0)
      swap(az, bz);
    float t = max(ax, az), end = min(bx, bz);
    if (t < 0 || t > depth || end < t)
      continue;
    float Y = t * y + 38;
    if (Y < 0)
      continue;
    if (Y > b.h) {
      if (y >= 0 || end * y + 38 > b.h)
        continue;
      t = (b.h - 38) / y;
      c = RGB{169, 168, 156} * (.83 + .21 * noise(t * x, t * z));
    } else
      c = facade(ax > az ? t * z - b.z + b.d : t * x - b.x + b.w, Y, b.h, cellNoise(b.x, b.z),
                 ax > az);
    depth = t;
    c = mix(c, haze, 1 - exp(-depth * .0043f));
  }
  return c;
}
int main() {
  for (int row = -6; row <= 6; row++)
    for (int i = -7; i <= 7; i++) {
      float x = i * 64 + cellNoise(i, row) * 33, z = row * 66 + cellNoise(row, i) * 27;
      if (hypot(x, z) < 79)
        continue;
      blocks.push_back({x, z, 12 + cellNoise(i, row) * 8, 6 + cellNoise(row, i) * 4,
                        3 * floorf(6 + cellNoise(17 + row, i) * 23) + 1.1f});
    }
  blocks.push_back({-41, 73, 14, 7, 58.1});
  blocks.push_back({59, 62, 12, 7, 46.1});
  constexpr int W = 4096, H = W / 2;
  printf("P6\n%d %d\n255\n", W, H);
  vector<unsigned char> pixels(W * H * 3);
#pragma omp parallel for schedule(dynamic)
  for (int j = 0; j < H; j++)
    for (int i = 0; i < W; i++) {
      RGB s{};
      for (float a : {.25f, .75f})
        for (float b : {.25f, .75f})
          s = s + shade(((i + a) / W - .5) * 6.2831853, (.5 - (j + b) / H) * 3.14159265) * .25;
      int k = 3 * (j * W + i);
      for (float v : {s.r, s.g, s.b})
        pixels[k++] = clamp(v, 0.f, 255.f);
    }
  fwrite(pixels.data(), 1, pixels.size(), stdout);
}
