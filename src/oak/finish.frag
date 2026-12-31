varying vec3 p,n,lit;
varying vec4 paint;
uniform float brightness;
uniform sampler2D baked,oakMap,woven,boards,grit,skim,dust;

float line(float x,float pitch,float w) {
  return 1.-smoothstep(w,w+.0001+fwidth(x),abs(fract(x/pitch+.5)-.5)*pitch);
}
vec3 landscape(vec2 q){
  vec3 c=vec3(.91,.824,.715);
  if(distance(q,vec2(.38,.72))<.152)c=vec3(.82,.356,.174);
  if(q.y<.34+q.x*.28+.085*sin(q.x*6.6))c=vec3(.8,.575,.326);
  if(q.y<.365+.126*sin(q.x*4.44-1.6))c=vec3(.386,.402,.286);
  if(q.y<.215+.125*sin(q.x*4.+1.47))c=vec3(.208,.245,.221);
  float d=length((q-vec2(.12,.35))*vec2(.9,1.));
  if(d<.322&&d>.235&&q.y>.28)c+=.21*line(d,.011,.0011);
  return c;
}
void main(){
  vec3 N=normalize(n);
  vec3 eye=normalize(cameraPosition-p);
  float grazing=pow(1.-abs(dot(N,eye)),3.);
  vec3 R=reflect(-eye,N);
  vec3 a=abs(N);
  vec2 uv=a.y>.68?p.xz:(a.x>a.z?p.zy:p.xy);
  vec3 base=paint.rgb/255.;
  int m=int(paint.a+.5);
  vec3 shine=vec3(0.);
  if(m==1){
    base*=1.+.088*(texture2D(skim,uv*.51).r-.536)+.091*(texture2D(grit,uv).r-.477);
  }else if(m==2){
    float grain=texture2D(grit,uv*vec2(.52,1.27)).r-.477;
    float mottling=texture2D(skim,uv*.68).r-.536;
    base*=1.+grain*.276+mottling*.185;
    if(p.y<.01||p.x<1.72)
      base*=1.-.129*max(line(uv.y-.12,.60,.001),line(uv.x-.09,1.20,.001));
    shine+=.076*grazing;
  }else if(m==3){
    float plank=texture2D(boards,uv*.45).g;
    base*=1.+(plank-.518)*1.85;
    shine+=vec3(.09,.099,.107)*grazing;
  }else if(m==4){
    vec2 grain=vec2(uv.x,uv.y)*vec2(1.02,.57);
    if(a.y>.68)grain=p.xz*.76;
    if(p.x>8.34&&p.y<.55)grain=uv.yx*vec2(1.,.52);
    base*=1.+(texture2D(oakMap,grain).r-.486)*2.49;
    shine+=.067*grazing;
  }else if(m==5||m==6||m==7){
    float weave=texture2D(woven,uv*(m==6?1.34:2.18)).r-.66;
    base*=1.+weave*(m==6?2.9:1.87)+.29*(texture2D(grit,uv*1.81).r-.477);
    if(m==6){
      vec2 e=vec2(1.265,1.495)-abs(uv-vec2(6.992,5.655));
      float border=min(e.x,e.y);
      if(border<.11)base*=.84+.10*line(border,.016,.003);
      if(border>.144&&border<.153)base*=.58;
      base*=.97+.042*sin(uv.y*127.)*(1.-smoothstep(.007,.044,fwidth(uv.y)));
    }
    shine+=.074*grazing;
    if(m==7)shine+=vec3(.21,.20,.19);
  }else if(m==8){
    base=landscape(vec2(1.-(p.x-2.337)/1.056,(p.y-.7725)/1.371));
    base*=1.+.58*(texture2D(grit,uv).r-.477);
  }else if(m==9||m==11){
    shine+=.041+.11*grazing+.05*R.y;
    // Project the reflected view into the plane of the balcony opening.
    if(m==9&&p.x>8.6&&R.z>.03){
      vec2 q=p.xy+R.xy*(7.3-p.z)/R.z;
      float d=max(abs(q.x-5.46)-1.21,abs(q.y-1.14)-1.14);
      float l=1.-smoothstep(-.03,.035,d);
      shine+=vec3(.11,.135,.156)*l*(.54+.46*smoothstep(.72,1.24,q.y));
    }
  }else if(m==10){
    base*=.56+.36*R.y+.23*sin(R.y*12.);
    shine+=.46*pow(max(0.,dot(R,vec3(-.23,.58,.78))),8.)+.086;
  }else if(m==14){
    shine+=.06*grazing+.16*pow(max(0.,dot(R,vec3(.3,.91,.28))),14.);
  }else if(m==16){
    base=mix(vec3(.41,.46,.46),vec3(.88,.878,.812),smoothstep(-.7,.38,R.y));
    shine+=.11+.16*grazing;
  }else if(m==17||m==18){
    vec2 scale=m==18? vec2(.048,.326):vec2(.612,.611);
    vec2 q=uv+vec2(.112,.016);
    base*=1.+.19*(texture2D(skim,q*.47).r-.536)+.116*(texture2D(grit,q).r-.477);
    base*=1.-(m==18?.23:.119)*max(line(q.x,scale.x,.0011),line(q.y,scale.y,.0011));
    if(m==18)base*=.87+.14*sin(130.9*q.x);
    shine+=.062*grazing;
  }else if(m>=19&&m<=21){
    // Broad honed stone, a more directional cut on the travertine pieces.
    vec2 st=m==20?uv*vec2(.33,3.18):uv*.56;
    float grain=texture2D(grit,st*.89).r-.477;
    float cloud=texture2D(skim,st).r-.536;
    float mineral=texture2D(dust,st*.38).g-.351;
    base*=1.+.18*grain+.21*cloud+.091*mineral;
    if(m==20)base*=1.+.21*cloud+.27*grain+.027*sin(st.y*35.+2.*mineral);
    if(m==21){
      vec2 q=uv-vec2(.3,.15);
      base*=1.-.14*max(line(q.x,1.20,.0012),line(q.y,a.y>.68?1.20:.6,.0012));
    }
    shine+=.061*grazing+.028*pow(max(R.y,0.),4.);
  }else if(m==22){
    // Muted reflection of the tall balcony opening in the smoked display.
    float k=max(R.z,.001);
    vec2 q=p.xy+R.xy*(7.3-p.z)/k;
    float window=(1.-smoothstep(.85,1.67,abs(q.x-5.46)))*(1.-smoothstep(1.9,2.55,q.y))*step(0.,R.z);
    shine+=vec3(.037+.068*grazing+.032*R.y)+vec3(.055,.07,.082)*window;
  }else if(m==12){
    gl_FragColor=vec4(base*vec3(1.2,1.11,1.),1.);return;
  }else if(m==13){
    float pleat=line(p.y,.012,.0012);
    gl_FragColor=vec4(base*(1.10-.226*abs(N.y)-.092*pleat),1.);return;
  }
  vec3 irradiance=lit.z<0.?texture2D(baked,lit.xy).rgb*(255./145.):lit;
  vec3 light=irradiance*brightness*vec3(.88,.91,.98);
  vec3 c=base*(2.64*light/(1.+.71*light))+shine;
  // Roll highlights off gently, preserving the weave and sunlit floor grain.
  c=min(c,.81)+.19*(1.-exp(-max(c-.81,0.)*5.26));
  gl_FragColor=vec4(c,1.);
}
