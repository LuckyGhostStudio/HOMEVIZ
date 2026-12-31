// Backlit blue packing film. Overlap, stretched edges and oblique folds
// are in roll coordinates so they do not swim as the viewer walks past.
varying vec2 sheet, wrap;
varying vec3 pos;
uniform float brightness;
float stripe(float phase, float halfWidth){
  float aa=clamp(fwidth(phase)*.55,.004,.24);
  float dist=abs(fract(phase+.5)-.5);
  return 1.-smoothstep(halfWidth-aa,halfWidth+aa,dist);
}
void main() {
  float u=sheet.x, v=sheet.y, seed=floor(wrap.x+.5), style=wrap.y;
  bool cap=style>1.5;
  bool post=style>.5 && !cap;
  float endFade=1.-smoothstep(0.,.13,min(v,1.-v));
  float variation=sin(seed*12.37);
  float pitch=7.8+.71*variation;
  float winding=v*pitch+.18*u*sin(4.*seed)+seed*.43;
  winding+=.05*sin(18.*v+seed+u*3.)+.06*sin(seed*2.4+u*1.4+v*7.);
  winding+=.32*endFade*sin(u*4.2+seed+v*.9)+.035*sin(9.*v+3.*u+seed);
  if(cap) winding=u*10.7+v*(.41+.31*sin(seed+u*6.))+seed;
  if(post) winding=pos.y*11.+.13*u;
  float seam=stripe(winding,.133+.037*sin(seed+v*4.));
  float lip=stripe(winding+.161,.012);
  float foldLine=cap ? u*26.+v*1.86 : (u + .33*v + seed)*4.7;
  float wrinkles=sin(foldLine*5.5+sin(winding*3.6))*sin(foldLine*2.9+seed);
  float gathered=cap ? .5+.5*sin(9.8*u+1.3*seed) : endFade;
  float pleats=stripe(foldLine+.28*sin(foldLine+2.*winding),.048)*gathered;
  float edge=cap ? 1.-smoothstep(0.,.12,v) : 1.-smoothstep(.0,.063,min(u,1.-u));
  // Slight compression and loose diagonal turns on individual bundles.
  float tie=0.;
  if(!cap && !post && mod(seed,5.)<1.) {
    float pinch=v-.48-.12*variation;
    tie=max(1.-smoothstep(.007,.033,abs(pinch-.075*(1.-u))),
            1.-smoothstep(.004,.029,abs(pinch+.061*(1.-u))));
  }
  float shade=1.+.055*variation+.048*sin(v*5.+2.*seed)-.22*seam-.22*edge-.24*pleats-.42*tie;
  shade+=.038*wrinkles*(.18+gathered)+.035*lip;
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  vec3 eye=normalize(cameraPosition-pos);
  float grazing=clamp(1.-abs(dot(n,eye)),0.,1.);
  vec3 c=mix(vec3(.005,.43,.714),vec3(.004,.644,.85),.46+.34*sin(v*4.6+seed));
  float alpha=.782+.096*seam+.112*edge+.09*tie;
  if(cap) {
    c=vec3(.013,.49,.718);
    shade*=.87+.12*sin(u*10.+seed);
    // Rounded top reflects the overcast sky. Film darkens over the tube.
    float arc=smoothstep(.61,.79,v);
    float sheen=smoothstep(.79,1.,v);
    shade=mix(shade,1.+.045*wrinkles,sheen*.8);
    c=mix(c,vec3(.117,.217,.316),arc);
    c+=vec3(.56,.59,.62)*sheen*(1.+.13*wrinkles);
    alpha=.86+.12*arc;
  } else {
    shade*=1.-.105*endFade;
    // More sky through the wrap at near-horizontal viewing angles.
    if(post) c*=.65;
    else c+=vec3(.0,.112,.117)*(1.-smoothstep(.08,.52,abs(eye.y)));
  }
  c=c*shade+pow(grazing,3.)*vec3(.14,.157,.17)+.065*pleats*max(0.,wrinkles);
  gl_FragColor=vec4(c*sqrt(brightness),clamp(alpha+.09*grazing,.77,.99));
}
