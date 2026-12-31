// Offline diffuse lighting for the furniture. Build an Embree triangle scene
// and accumulate two bounces into a vertex cache. Output is square-root RGB.
#include <embree4/rtcore.h>
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;
struct V {
  float x,y,z;
  V operator+(V b) const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b) const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(V b) const{return {x*b.x,y*b.y,z*b.z};}
  V operator*(float k) const{return {x*k,y*k,z*k};}
  float dot(V b) const{return x*b.x+y*b.y+z*b.z;}
  V cross(V b) const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
  V unit() const{return *this*(1/sqrtf(max(dot(*this),1.e-15f)));}
};
struct Vertex {V p,n,color;float emission;};
RTCScene scene;
vector<Vertex> verts;
vector<unsigned> tri;
vector<V> cache;
RTCRay ray(V p,V d,float far=80){
  RTCRay r{};
  r.org_x=p.x;r.org_y=p.y;r.org_z=p.z;
  r.dir_x=d.x;r.dir_y=d.y;r.dir_z=d.z;
  r.tnear=.00015f;r.tfar=far;r.mask=~0u;
  return r;
}
bool visible(V p,V d,float far){
  auto r=ray(p,d,far);
  rtcOccluded1(scene,&r);
  return r.tfar>0;
}
struct Lamp {V p;float power;};
const Lamp lamps[]={
  {{3.426,1.562,5.334},.235f},{{3.426,2.01,5.334},.085f},
  {{6.62,1.24,6.887},.063f},{{6.62,1.58,6.887},.061f},
  {{3.0,2.47,3.38},.066f},{{3.08,2.47,7.05},.105f},
  {{8.62,2.47,4.72},.088f},{{8.62,2.47,6.68},.094f},
  {{4.76,2.47,3.36},.082f},{{7.58,2.47,3.36},.09f},
  {{1.05,2.40,4.26},.126f},{{1.05,2.40,5.5},.14f},{{1.05,2.40,6.73},.12f}
};
float sq(float x){return x*x;}
V sample(unsigned id,int steps,unsigned pass){
  auto &v=verts[id];
  V n=v.n.unit(),p=v.p+n*.0014f;
  V u=n.cross(abs(n.y)<.84f?V{0,1,0}:V{1,0,0}).unit(),w=n.cross(u);
  float phi=(id*2654435761u+pass*13012617u)*1.46291808e-9f;
  float c=cosf(phi),s=sinf(phi),ao=0;
  V sum{};
  for(int i=0;i<steps;i++){
    float t=(i+.5f)/steps,r=sqrtf(t);
    V d=n*sqrtf(1-t)+u*(c*r)+w*(s*r);
    float tmp=c;c=-.73736888f*c-.67549029f*s;s=.67549029f*tmp-.73736888f*s;
    RTCRayHit hit{};
    hit.ray=ray(p,d);hit.hit.geomID=RTC_INVALID_GEOMETRY_ID;
    rtcIntersect1(scene,&hit);
    if(hit.hit.geomID==RTC_INVALID_GEOMETRY_ID){
      sum=sum+V{1.04f,1.12f,1.22f}*(.87f+max(-.54f,d.y)*1.27f);
    }else{
      auto *f=tri.data()+hit.hit.primID*3;
      float a=hit.hit.u,b=hit.hit.v;
      sum=sum+cache[f[0]]*(1-a-b)+cache[f[1]]*a+cache[f[2]]*b;
      ao+=.19f/(.19f+hit.ray.tfar);
    }
  }
  const float open=1-ao/steps;
  sum=sum*(1.f/steps);
  sum=sum+V{.056f,.051f,.044f}*((.24f+.76f*open)*(.84f+.16f*n.y));
  // Soft late-afternoon sunlight through the open south elevation.
  V sun={-.29f,.465f,.837f};
  if(n.dot(sun)>0){
    int rays=pass==2?24:6;
    int direct=0;
    for(int i=0;i<rays;i++){
      float a=phi+i*2.39996f, r=.049f*sqrtf((i+.5f)/rays);
      direct+=visible(p,sun+V{r*cosf(a),r*sinf(a),0},80);
    }
    sum=sum+V{1.15f,1.0f,.77f}*(direct*n.dot(sun)/rays);
  }
  float fill=0;
  for(auto &lamp:lamps){
    V d=lamp.p-p;
    if(n.dot(d)<=0||d.dot(d)>10)continue;
    if(visible(p,d,.998f))fill+=lamp.power*n.dot(d.unit())/(.124f+d.dot(d));
  }
  // Integrated warm linear lights, confined to the adjacent joinery.
  if(p.z>3.1f&&p.z<7.32f&&p.x>1.9f&&p.x<8.9f){
    float rim=min(min(abs(p.z-3.61f),abs(p.z-6.79f)),min(abs(p.x-2.428f),abs(p.x-8.372f)));
    if(p.y>2.67f)fill+=.38f*expf(-5.8f*rim);
    if(p.z>4.15f)fill+=.2f*expf(-7*sqrtf(sq(p.x-8.629f)+sq(p.y-.173f)));
    if(p.x>8.71f)fill+=.21f*expf(-15*abs(p.z-6.92f));
    if(p.z<3.53f&&p.x<3.89f&&p.y<1.87f)
      fill+=.26f*expf(-4*sqrtf(sq(p.z-3.29f)+sq(p.y-(p.y<1.5f?1.49f:1.85f))));
  }
  if(p.x<.76f&&p.z>4.53f&&p.z<7.3f&&p.y<1.52f)
    fill+=.37f*expf(-2.4f*sqrtf(sq(p.x-.35f)+sq(p.y-1.5f)));
  sum=sum+V{1,.754f,.478f}*fill;
  return sum*(.28f+.72f*open);
}
int main(int argc,char**argv){
  unsigned count,total,indices;
  if(fread(&count,4,1,stdin)!=1||fread(&total,4,1,stdin)!=1||fread(&indices,4,1,stdin)!=1)return 1;
  verts.resize(total);tri.resize(indices);
  if(fread(verts.data(),sizeof(Vertex),total,stdin)!=total||fread(tri.data(),4,indices,stdin)!=indices)return 2;
  RTCDevice device=rtcNewDevice(nullptr);scene=rtcNewScene(device);
  auto geo=rtcNewGeometry(device,RTC_GEOMETRY_TYPE_TRIANGLE);
  rtcSetSharedGeometryBuffer(geo,RTC_BUFFER_TYPE_VERTEX,0,RTC_FORMAT_FLOAT3,verts.data(),0,sizeof(Vertex),total);
  rtcSetSharedGeometryBuffer(geo,RTC_BUFFER_TYPE_INDEX,0,RTC_FORMAT_UINT3,tri.data(),0,12,indices/3);
  rtcCommitGeometry(geo);rtcAttachGeometry(scene,geo);rtcCommitScene(scene);
  int spp=argc>1?max(4,atoi(argv[1])):192;
  cache.resize(total);
  vector<V> lighting(count);
  for(unsigned i=0;i<total;i++)cache[i]=verts[i].color*.15f;
  for(unsigned pass=0;pass<3;pass++){
    #pragma omp parallel for schedule(dynamic,128)
    for(unsigned i=0;i<count;i++)lighting[i]=sample(i,pass==2?spp:max(8,spp/5),pass);
    for(unsigned i=0;i<count;i++)cache[i]=(lighting[i]*.84f+V{1,1,1}*verts[i].emission)*verts[i].color;
    fprintf(stderr,"Lighting pass %d / 3\n",pass+1);
  }
  // Filter neighbours on the same smooth surface only. Do not smear
  // across mesh seams, cabinet edges or large irradiance jumps.
  vector<V> sums(count);
  vector<float> weights(count);
  for(int pass=0;pass<4;pass++){
    fill(sums.begin(),sums.end(),V{});
    fill(weights.begin(),weights.end(),0.f);
    for(unsigned k=0;k<indices&&tri[k]<count;k+=3)for(int i=0;i<3;i++){
      unsigned a=tri[k+i],b=tri[k+(i+1)%3];
      V d=verts[a].p-verts[b].p;
      if(d.dot(d)>.009f||verts[a].n.dot(verts[b].n)<.92f)continue;
      float w=1/(1+sq((lighting[a].y-lighting[b].y)/(.023f+.096f*lighting[a].y)));
      sums[a]=sums[a]+lighting[b]*w;weights[a]+=w;
      sums[b]=sums[b]+lighting[a]*w;weights[b]+=w;
    }
    for(unsigned i=0;i<count;i++)lighting[i]=(lighting[i]*4+sums[i])*(1/(weights[i]+4));
  }
  const int height=(count+1023)/1024;
  printf("P6\n1024 %d\n255\n",height);
  lighting.resize(1024*height);
  for(auto q:lighting)for(float a:{q.x,q.y,q.z})putchar(clamp(int(145*sqrtf(max(0.f,a))+.5f),0,255));
  rtcReleaseGeometry(geo);rtcReleaseScene(scene);rtcReleaseDevice(device);
}
