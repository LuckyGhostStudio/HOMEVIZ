varying vec3 ray;
uniform sampler2D sky,city;
uniform float daylight,sunset;
uniform bool finished;
float randomCell(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
// Approximate the facing blocks, without logos or photographic textures.
// Set window spacing and floor bands in world units for consistent parallax.
vec3 facade(vec2 p, float height, vec3 reflection) {
  vec2 uv=p/vec2(1.52,3.22);
  vec2 cell=floor(uv),f=fract(uv);
  float v=randomCell(cell);
  float reveal=1.-smoothstep(.0,.1,abs(f.x-.5));
  vec3 pane=vec3(.29,.38,.43)+reflection*.115+v*.12;
  if(v>.84) pane+=.095;
  if(v>.94 && f.y<.74) pane+=.18;
  pane*=.82+.18*smoothstep(.0,.19,f.y);
  if(f.x<.055 || f.y<.055 || f.y>.52) pane*=.73;
  vec3 stone=vec3(.782,.776,.75)+.044*v;
  if(f.x<.019)stone*=.90;
  if(p.y>height-1.7) return stone-.045*reveal;
  if(f.y>.60) return stone-.16*(1.-smoothstep(.60,.65,f.y));
  return pane;
}
vec3 street(vec2 q, vec3 earth){
  float z=q.y;
  vec3 c=vec3(.68,.663,.633);
  float noise=randomCell(floor(q*4.));
  if(z<-50. && (q.x>4. || q.x< -25.)) c*=.74;
  if((q.x>3.||q.x< -25.) && z> -44. && z< -38.){
    c=earth*vec3(.76,.91,.65);
    float shrub=length(vec2(mod(q.x,5.)-2.5,z+40.5));
    c*=mix(.55,1.,smoothstep(1.17,1.68,shrub+.33*noise));
  }
  if(z> -36. && z< -17.){
    c=vec3(.472,.48,.485);
    float line=step(.95,fract((z+36.)/3.8));
    c+=.24*line*step(.36,fract(q.x*.16));
    if(abs(z+26.5)<.17)c=vec3(.86,.76,.55);
  }
  if (z> -13.) c=mix(earth,vec3(.69,.589,.52),.69);
  return c+noise*.037;
}
void main(){
  vec3 d=normalize(ray);
  if(finished){
    vec2 e=vec2(.5+atan(d.x,-d.z)*.15915494,.5+asin(d.y)*.31830989);
    vec3 blocks=texture2D(city,e).rgb;
    float gloss=step(.37,blocks.b)*step(blocks.r,.623)*step(abs(d.y),.29);
    vec3 evening=vec3(.065,.125,.232)*blocks;
    float lights=step(.797,randomCell(floor(e*vec2(307.,146.))));
    evening+=vec3(.89,.625,.287)*lights*gloss;
    vec3 c=mix(evening,mix(blocks*1.04+.08,vec3(.996,.682,.443)*blocks+.079,sunset),sqrt(daylight));
    gl_FragColor=vec4(c,1.);
    return;
  }
  vec2 uv=vec2(atan(-d.x,d.z)*.15915494+.353,asin(d.y)*.245+.502);
  vec3 c=texture2D(sky,uv).rgb;
  c=mix(vec3(dot(c,vec3(.24,.62,.14))),c,.76);
  c=mix(c,vec3(.84,.90,.98),.13);
  c=1.-pow(1.-c,vec3(1.53));
  vec3 overcast=mix(vec3(.948,.966,.989),vec3(.73,.80,.87),smoothstep(.01,.65,d.y));
  c=mix(c,overcast,smoothstep(.0,.22,d.y)*.9);
  if(d.z<0.){
    vec3 north=mix(c,overcast,smoothstep(-.06,.055,d.y));
    float t=-(52.+cameraPosition.z)/min(-.002,d.z);
    vec2 p=cameraPosition.xy+d.xy*t;
    p.y+=14.;
    if(d.y<0. && p.y < 0.) {
      vec2 q=cameraPosition.xz-d.xz*(14.+cameraPosition.y)/d.y;
      north=street(q,c);
    }
    float top=p.x< -24.?23.4:(p.x<32.?27.4:11.2);
    if(((p.x>5. && p.x<86.) || (p.x< -24. && p.x> -77.)) && p.y<top && p.y>=0.){
      north=facade(p,top,c);
      if(p.y<3.25) {
        north*=.77;
        if(mod(p.x,4.6)<.45) north=vec3(.72,.69,.64);
      }
      if(p.y>3.2 && p.y<3.62) north=vec3(.435,.415,.39);
    }
    if(p.x>=-24. && p.x<=5. && p.y>=0. && p.y<10.){
      float back=-(96.+cameraPosition.z)/min(-.002,d.z);
      vec2 q=cameraPosition.xy+d.xy*back+vec2(0.,14.);
      if(q.y>=0. && q.y<10.)north=mix(facade(q,10.,c),vec3(.84,.835,.815),.51);
      if(q.y<0.)north=vec3(.70,.686,.662);
    }
    c=mix(c,mix(north,vec3(.892,.915,.945),.16),smoothstep(.05,.45,-d.z));
  }
  gl_FragColor=vec4(c,1.);
}
