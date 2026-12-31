// Offline diffuse light transport for the axis-aligned shell.
// Build a BVH, gather indirect irradiance into two coarse buffers, then
// supersample visibility at the final resolution. Distances are in metres.
#include <algorithm>
#include <array>
#include <cmath>
#include <iostream>
#include <numeric>
#include <vector>
using namespace std;
struct V {
  float a[3]{};
  float &operator[](int i){ return a[i]; }
  float operator[](int i)const{return a[i];}
  V operator+(V b)const{return {a[0]+b[0],a[1]+b[1],a[2]+b[2]};}
  V operator-(V b)const{return {a[0]-b[0],a[1]-b[1],a[2]-b[2]};}
  V operator*(float k)const{return {a[0]*k,a[1]*k,a[2]*k};}
};
struct Rect {int x,y,w,h;};
struct Box { V lo,hi; float rho; Rect rect[6]; };
struct Node { V lo,hi; int left=-1,right=-1,obj=-1,axis=0; };
vector<Box> boxes;
vector<int> order;
vector<Node> tree;
int build(int l,int r) {
  int index=tree.size(); tree.emplace_back();
  Node n;
  for(int i=0;i<3;i++){
    n.lo[i]=1000; n.hi[i]=-1000;
    for(int j=l;j<r;j++){
      n.lo[i]=min(n.lo[i],boxes[order[j]].lo[i]);
      n.hi[i]=max(n.hi[i],boxes[order[j]].hi[i]);
    }
  }
  if(l+1==r)n.obj=order[l];
  else {
    V d=n.hi-n.lo;
    int k=d[0]>d[1]?0:1;
    if(d[2]>d[k])k=2;
    int m=(l+r)/2;
    nth_element(order.begin()+l,order.begin()+m,order.begin()+r,[=](int i,int j){
      return boxes[i].lo[k]+boxes[i].hi[k]<boxes[j].lo[k]+boxes[j].hi[k];
    });
    n.left=build(l,m); n.right=build(m,r); n.axis=k;
  }
  tree[index]=n;
  return index;
}
struct Hit { float t=100; int face=-1; };
void trace(int idx,V p,V inv,Hit &hit) {
  const auto &n=tree[idx];
  V a=n.lo-p,b=n.hi-p;
  float near=-100,far=hit.t;
  int side=0;
  for(int i=0;i<3;i++){
    float ta=a[i]*inv[i],tb=b[i]*inv[i];
    if(min(ta,tb)>near){near=min(ta,tb);side=i*2+(ta>tb);}
    far=min(far,max(ta,tb));
  }
  if(near>=far || far<=0)return;
  if(n.obj>=0){
    hit.t=max(0.f,near);
    hit.face=6*n.obj+side;
    return;
  }
  bool rev=inv[n.axis]<0;
  trace(rev?n.right:n.left,p,inv,hit);
  trace(rev?n.left:n.right,p,inv,hit);
}
Hit ray(V p,V d) {
  Hit hit;
  trace(0,p,{1.f/d[0],1.f/d[1],1.f/d[2]},hit);
  return hit;
}
struct Cache {
  int w,h;
  vector<V> light;
};
vector<Cache> prevLight;
V indirect(int f,V p){
  auto &b=boxes[f/6];
  const auto &c=prevLight[f];
  if(!c.w)return V{.15,.16,.17}*b.rho;
  int u=(f/2+1)%3,v=(u+1)%3;
  int x=clamp(int((p[u]-b.lo[u])/(b.hi[u]-b.lo[u])*c.w),0,c.w-1);
  int y=clamp(int((p[v]-b.lo[v])/(b.hi[v]-b.lo[v])*c.h),0,c.h-1);
  return c.light[y*c.w+x]*b.rho;
}
unsigned hash32(unsigned v){
  v=(v^(v>>16))*0x7feb352d;
  v=(v^(v>>15))*0x846ca68b;
  return v^(v>>16);
}
const V sun={-.36f,.39f,.847f};
V light(V p,int f,int steps,unsigned key,bool fine){
  int axis=(f/2)%3,u=(axis+1)%3,v=(axis+2)%3;
  int sign=(f%2)*2-1;
  V sum{};
  float ao=0;
  float phi=hash32(key)*1.46291808e-9f;
  float c=cosf(phi),s=sinf(phi);
  // A cosine-weighted Fibonacci hemisphere, independently rotated at each sample.
  for(int j=0;j<steps;j++){
    float r2=(j+.5f)/steps,r=sqrtf(r2);
    V d;
    d[axis]=sign*sqrtf(1-r2);
    d[u]=r*c; d[v]=r*s;
    float old=c;
    c=-.73736888f*c-.67549029f*s;
    s=.67549029f*old-.73736888f*s;
    Hit h=ray(p,d);
    if(h.face<0) {
      float sky=clamp(.72f+1.15f*d[1],.28f,1.7f);
      sum=sum+V{1.05f,1.124f,1.215f}*sky;
    } else {
      sum=sum+indirect(h.face,p+d*h.t);
      ao+=.21f/(.21f+h.t);
    }
  }
  sum=sum*(1.f/steps);
  float open=1-ao/steps;
  sum=sum+V{.032f,.032f,.031f}*(.2f+.8f*open);
  float cosSun=sun[axis]*sign;
  if(cosSun>0){
    int samples=fine?14:4;
    float direct=0;
    for(int j=0;j<samples;j++){
      float a=phi+2.399963f*j,r=.095f*sqrtf((j+.5f)/samples);
      auto hit=ray(p,sun+V{r*cosf(a),r*sinf(a),0});
      if(hit.face<0)direct++;
    }
    sum=sum+V{.285f,.266f,.231f}*(cosSun*direct/samples);
  }
  return sum*(.43f+.57f*open);
}
int main(int argc,char**argv){
  int W,H,pad,N;
  cin>>W>>H>>pad>>N;
  boxes.resize(N);
  for(int i=0;i<N;i++){
    auto &b=boxes[i];
    for(float &v:b.lo.a)cin>>v;
    for(float &v:b.hi.a)cin>>v;
    cin>>b.rho;
    for(auto &r:b.rect)cin>>r.x>>r.y>>r.w>>r.h;
    if(b.rho>0)order.push_back(i);
  }
  if(!cin)return 1;
  build(0,order.size());
  vector<unsigned char> rgb(W*H*3);
  prevLight.resize(N*6);
  const int samples=argc>1?atoi(argv[1]):128;
  for(int pass=0;pass<4;pass++){
    bool fine=pass==3;
    auto out=vector<Cache>(6*N);
    #pragma omp parallel for schedule(dynamic,1)
    for(int f=0;f<6*N;f++){
      auto &b=boxes[f/6];
      auto rect=b.rect[f%6];
      if(!rect.w)continue;
      int axis=f/2%3,u=(axis+1)%3,v=(axis+2)%3;
      int w=fine?rect.w:(rect.w+4)/5,h=fine?rect.h:(rect.h+4)/5;
      auto &cell=out[f];
      cell.w=w;cell.h=h;cell.light.resize(w*h);
      for(int y=0;y<h;y++) for(int x=0;x<w;x++){
        V p;
        p[axis]=f%2?b.hi[axis]+.002f:b.lo[axis]-.002f;
        p[u]=b.lo[u]+(b.hi[u]-b.lo[u])*(x+.5f)/w;
        p[v]=b.lo[v]+(b.hi[v]-b.lo[v])*(y+.5f)/h;
        cell.light[y*w+x]=light(p,f,samples,f*15485863u+y*w+x,fine);
      }
      if(!fine)continue;
      // Small edge-preserving filter; dilate each island for GPU interpolation.
      for(int y=-pad;y<h+pad;y++)for(int x=-pad;x<w+pad;x++){
        int i=clamp(x,0,w-1),j=clamp(y,0,h-1);
        V center=cell.light[j*w+i],avg{};
        float weight=0;
        for(int a=max(0,j-2);a<=min(h-1,j+2);a++)for(int b=max(0,i-2);b<=min(w-1,i+2);b++){
          V q=cell.light[a*w+b];
          float diff=(q[1]-center[1])/(.013f+.21f*center[1]);
          float k=1.f/(1.f+diff*diff+.65f*((a-j)*(a-j)+(b-i)*(b-i)));
          weight+=k;avg=avg+q*k;
        }
        for(int channel=0;channel<3;channel++)
          rgb[((rect.y+y)*W+rect.x+x)*3+channel]=clamp(174.f*sqrtf(avg[channel]/weight),0.f,255.f);
      }
    }
    prevLight.swap(out);
    cerr<<"pass "<<pass+1<<" / 4\n";
  }
  cout<<"P6\n"<<W<<" "<<H<<"\n255\n";
  cout.write((char*)rgb.data(),rgb.size());
}
