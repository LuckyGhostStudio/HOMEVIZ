// Offline equirectangular ray tracer. Use baked multi-bounce diffuse lighting
// and trace view-dependent paths, including mirrors and glazing, at full size.
#define HOMEVIZ_TOUR
#include "oak.cpp"

struct Texture {
  int w, h;
  vector<unsigned char> data;
  void read(const string &name) {
    FILE *f = fopen((".generated/" + name + ".ppm").c_str(), "rb");
    if (!f || fscanf(f, "P6 %d %d 255", &w, &h) != 2)
      abort();
    fgetc(f);
    data.resize(3 * w * h);
    if (fread(data.data(), 1, data.size(), f) != data.size())
      abort();
    fclose(f);
  }
  V at(int id) const {
    const auto p = &data[3 * id];
    return {float(*p), float(p[1]), float(p[2])};
  }
  V tex(float u, float v) const {
    int x = int((u - floorf(u)) * w), y = int((-v - floorf(-v)) * h);
    return at((y % h) * w + (x % w));
  }
};
Texture city, linen, wood, planks, grain, light;
V env(V d) {
  V c = city.tex(.5f + atan2f(d.x, -d.z) * .15915494f,
                 .5f + asinf(clamp(d.y, -1.f, 1.f)) * .3183099f);
  return c * 1.04f + V{19, 18, 15};
}
float seam(float x, float width) {
  return clamp(1.7f - abs(remainderf(x, width)) * 740.f, 0.f, 1.f);
}
V trace(V o, V d, int depth = 0) {
  RTCRayHit hit{};
  hit.ray = ray(o, d);
  hit.hit.geomID = RTC_INVALID_GEOMETRY_ID;
  rtcIntersect1(scene, &hit);
  if (hit.hit.geomID == RTC_INVALID_GEOMETRY_ID)
    return env(d);
  auto *t = &tri[3 * hit.hit.primID];
  Vertex &a = verts[t[0]], &b = verts[t[1]], &c = verts[t[2]];
  float s = hit.hit.u, k = hit.hit.v, l = 1 - s - k;
  V p = o + d * hit.ray.tfar, n = (a.n * l + b.n * s + c.n * k).unit();
  if (n.dot(d) > 0)
    n = n * (-1);
  V base = a.color;
  int m = int(a.emission);
  if (m == 12 || m == 13)
    return base * 1.18f;
  float cosi = abs(n.dot(d)), fres = powf(1 - cosi, 5);
  V r = d - n * (2 * d.dot(n));
  if (m == 15) {
    if (depth >= 6)
      return env(d);
    V trans = trace(p + d * .0005f, d, depth + 1) * V{.965, .986, .994};
    float f = .04f + .47f * fres;
    if (depth > 1)
      return trans;
    return trans * (1 - f) + trace(p + n * .0004f, r, depth + 1) * f;
  }
  if (m == 23)
    return {210, 222, 225};
  if (m == 16 && depth < 3)
    return trace(p + n * .0006f, r, depth + 1) * V{.92, .96, .95};
  V lit = cache[t[0]] * l + cache[t[1]] * s + cache[t[2]] * k;
  bool up = abs(n.y) > .68f;
  float x = up ? p.x : (abs(n.x) > abs(n.z) ? p.z : p.x), y = up ? p.z : p.y;
  float sheen = .01f;
  if (m == 3 || m == 4) {
    auto q = (m == 3 ? planks : wood).tex(x * (m == 3 ? .45f : .93f), y * (m == 3 ? .45f : .53f));
    base = base * (1 + (m == 3 ? (q.y - 132) * .007f : (q.x - 124) * .0091f));
    sheen = .038;
  } else if (m >= 5 && m <= 7) {
    float w = linen.tex(2 * x, 2 * y).x;
    base = base * (1 + (w - 169) * .0057f + .084f * fres);
    if (m == 7)
      lit = lit * .74f + V{.27, .27, .28};
  } else if (m == 8) {
    float u = 1 - (x - 2.337) / 1.056, v = (y - .7725) / 1.371;
    if (hypotf(u - .38, v - .72) < .152)
      base = {220, 104, 51};
    if (v < .34 + u * .28 + .08 * sin(u * 6.6))
      base = {189, 142, 77};
    if (v < .36 + .12 * sin(u * 4.44 - 1.6))
      base = {93, 108, 88};
    if (v < .22 + .13 * sin(u * 4 + 1.47))
      base = {43, 66, 57};
  } else if (m == 1 || m == 2 || m >= 17 && m <= 21) {
    float g = grain.tex(x * .7, y * (m == 20 ? 3 : .7)).x - 122;
    float v = grain.tex(.163 * x + .056 * y, y * .217).y - 122;
    base = base * (1 + (g * .0017f + v * .0014f) * (m == 1 ? .25f : 1.f));
    if (m == 21 || m == 17 || m == 18 || m == 2 && up) {
      base = base * (1 - .22f * max(seam(x - .3f, m == 21   ? 1.2f
                                                  : m == 18 ? .048f
                                                            : .60f),
                                    seam(y - .15f, up && m == 21 ? 1.2f : .6f)));
    }
    if (m == 20)
      base = base * (1 + g * .0018f + .027f * sinf(104 * y + v * .04f));
    if (m != 1)
      sheen = .042;
  }
  V color = base * V{lit.x * 2.38f / (1 + .79f * lit.x), lit.y * 2.36f / (1 + .79f * lit.y),
                     lit.z * 2.42f / (1 + .79f * lit.z)};
  // Resolve fine contact shadows missing from the sparse irradiance grid.
  if (depth == 0 && p.y < .1f && up) {
    float occ = 0;
    for (V q : {V{.48f, .9f, .2f}, V{-.2f, .94f, .54f}, V{-.48f, .9f, -.2f}, V{.2f, .94f, -.54f}}) {
      RTCRayHit h{};
      h.ray = ray(p + n * .001f, q, .54f);
      h.hit.geomID = RTC_INVALID_GEOMETRY_ID;
      rtcIntersect1(scene, &h);
      if (h.hit.geomID != RTC_INVALID_GEOMETRY_ID)
        occ += .147f / (.147f + h.ray.tfar);
    }
    color = color * (1 - .152f * occ);
  }
  if (depth < 2 &&
      (m == 9 || m == 10 || m == 11 || m == 22 || m == 14 || up && sheen > .03f && p.y < 1.6)) {
    float weight = (m == 9 || m == 11 || m == 22 ? .165f
                    : m == 10                    ? .63f
                    : m == 14                    ? .13f
                                                 : sheen) +
                   .22f * fres;
    V ref = trace(p + n * .0007f, r, depth + 1);
    color = color * (1 - weight * .7f) + ref * weight;
  }
  return color;
}
int main(int argc, char **argv) {
  if (argc != 4)
    return 1;
  string style = argv[1];
  int id = atoi(argv[2]), width = atoi(argv[3]), height = width / 2;
  V camera;
  FILE *cams = fopen((".generated/" + style + ".cams").c_str(), "r");
  for (int i = 0; i <= id; i++)
    if (fscanf(cams, "%f%f%f", &camera.x, &camera.y, &camera.z) != 3)
      return 2;
  unsigned count, total, indices;
  FILE *f = fopen((".generated/" + style + ".tour").c_str(), "rb");
  if (fread(&count, 4, 1, f) != 1 || fread(&total, 4, 1, f) != 1 || fread(&indices, 4, 1, f) != 1)
    return 3;
  verts.resize(total);
  tri.resize(indices);
  cache.resize(total);
  if (fread(verts.data(), sizeof(Vertex), total, f) != total ||
      fread(tri.data(), 4, indices, f) != indices)
    return 4;
  light.read(style);
  city.read("city");
  grain.read("grey_plaster_02");
  linen.read("rough_linen");
  planks.read("laminate_floor_02");
  wood.read("white_oak_veneer");
  for (unsigned i = 0; i < total; i++)
    cache[i] = i < count ? light.at(i) * (1.f / 145.f) : V{.51, .52, .54};
  RTCDevice device = rtcNewDevice(nullptr);
  scene = rtcNewScene(device);
  auto geo = rtcNewGeometry(device, RTC_GEOMETRY_TYPE_TRIANGLE);
  rtcSetSharedGeometryBuffer(geo, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, verts.data(), 0,
                             sizeof(Vertex), total);
  rtcSetSharedGeometryBuffer(geo, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, tri.data(), 0, 12,
                             indices / 3);
  rtcCommitGeometry(geo);
  rtcAttachGeometry(scene, geo);
  rtcCommitScene(scene);
  vector<unsigned char> pixels(width * height * 3);
#pragma omp parallel for schedule(dynamic, 4)
  for (int y = 0; y < height; y++)
    for (int x = 0; x < width; x++) {
      float a = ((x + .5f) / width - .5f) * 6.2831853f,
            b = (.5f - (y + .5f) / height) * 3.14159265f;
      V c = trace(camera, {sinf(a) * cosf(b), sinf(b), -cosf(a) * cosf(b)});
      int j = 3 * (y * width + x);
      for (float v : {c.x, c.y, c.z})
        pixels[j++] = clamp(v > 221 ? 221 + 34 * (1 - expf(-(v - 221) / 34)) : v, 0.f, 255.f);
    }
  printf("P6\n%d %d\n255\n", width, height);
  fwrite(pixels.data(), 1, pixels.size(), stdout);
  rtcReleaseGeometry(geo);
  rtcReleaseScene(scene);
  rtcReleaseDevice(device);
}
