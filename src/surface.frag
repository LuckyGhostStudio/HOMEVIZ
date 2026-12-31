uniform sampler2D atlas,grit,formwork,dust,skim;
uniform float brightness;
varying vec3 coord,N;
varying vec2 atlasUV;
varying float materialID;
float edge(float x, float stepSize, float size){
  float d=abs(fract(x/stepSize+.5)-.5)*stepSize;
  return 1.-smoothstep(0.,size+fwidth(x),d);
}
void main(){
  vec3 n=abs(N);
  vec2 st=coord.xz*n.y+vec2(coord.z,coord.y)*n.x+coord.xy*n.z;
  vec3 view=normalize(cameraPosition-coord);
  float facing=max(0.,dot(view,N));
  float up=N.y*.11+.94;
  int kind=int(materialID+.5);
  vec3 colour;
  float alpha=1.;
  if(kind<9){
    vec3 lm=texture2D(atlas,atlasUV).rgb;
    float grains=texture2D(grit,st*.425).g-.477;
    vec3 earth=texture2D(dust,st*.357).rgb;
    float stain=earth.g-.351;
    float smudge=texture2D(skim,st*.254).r-.536;
    float form=texture2D(formwork,st*.326).r-.635;
    float grey=1.;
    vec3 tint=vec3(1.016,.999,.975);
    if(kind<2){
      // Cast concrete soffits and shear walls.
      grey=.96+form*1.84+.52*stain+.25*grains;
      if(n.y<.5){
        // Imprints on the concrete return around the lift core.
        grey+=.47*grains+.97*min(0.,smudge+.03);
        grey-=.115*edge(st.y+.017,.57,.009);
      }
      if(N.y<-.5&&coord.z<.61&&coord.x<5.4){
        // Taped joints on the unfinished entrance soffit.
        float joint=max(edge(st.x-.25,1.22,.09),edge(st.y+.24,1.2,.097));
        grey+=.25*joint;
        float drill=length(vec2(mod(coord.x-.6,1.78)-.89,coord.z+.86));
        grey*=.10+.9*smoothstep(.066,.073,drill);
      }
      float joint=max(edge(st.x+.23,1.22,.009),edge(st.y+.38,2.44,.008));
      grey+=.065*joint;
      tint=vec3(1.05,1.01,.946);
    } else if(kind<4 || kind==5 || kind==6) {
      grey=.90+stain*1.42+grains*.58+smudge*.48;
      if(kind==2) grey=.995+grains*.27+stain*.52+.022*sin(st.x*714.)*max(0.,1.-fwidth(st.x)*160.);
      if(kind==5) grey=.78+grains*1.3+stain*.95;
      if(kind==6) grey=.52+grains*.72+stain*.8;
      tint=vec3(1.042,1.,.945)+.28*(earth-earth.g);
      grey+=.105*pow(1.-facing,3.);
    } else if(kind==4){
      grey=1.0+.72*smudge+.50*grains+.52*stain;
      bool wet=(coord.x>5.46&&coord.x<7.44&&coord.z<2.94)||(coord.x>13.66&&coord.z<1.54);
      if(wet)grey+=.68*grains;
      // Mortar darkens at the base, with faint site datum lines.
      float foot=1.-smoothstep(.01,.155+grains*.19,coord.y);
      grey-=foot*(.09+.26*abs(grains));
      float ref=abs(coord.y-1.025);
      grey-=.17*(1.-smoothstep(.0,.002+fwidth(coord.y),ref))*step(5.35,coord.x);
      if(n.y<.5 && coord.x>7.6){
        float d=length(vec2(mod(st.x+.18,2.65)-1.325,ref));
        tint=mix(vec3(.72,.24,.21),tint,smoothstep(.014,.022,d));
      }
      if(coord.y<0.)grey*=.65;
    } else if(kind==7) {
      grey=1.05-.11*max(edge(st.x,.9,.002),edge(st.y,.45,.002));
    } else {tint=vec3(.67,.9,.87);grey=1.+grains+.23*stain;}
    // Light map stores sqrt(irradiance). Soft rolloff preserves bright concrete.
    vec3 lit=lm*2.02*brightness;
    colour=lit/(1.005+.38*lit)*clamp(grey,.39,1.4)*tint;
  } else if(kind==9||kind==10){
    colour=vec3(.162,.175,.189)*up+vec3(.11)*pow(1.-facing,3.);
    if(kind==10)colour+=.076;
  } else if(kind==11) {
    colour=vec3(.67,.655,.629)*(.72+.21*N.x+.10*N.z+.20*N.y);
  } else if(kind==12)colour=vec3(.11,.34,.46);
  else if(kind==13) {
    float fold=texture2D(grit,st*vec2(1.25,.21)).g-.47;
    colour=vec3(.058,.585,.795)*(up+.5*fold+.06*sin(97.*coord.y));
    colour*=.93+.12*cos(coord.x*16.+coord.z*3.);
    float t=st.x+st.y*.021;
    colour*=.78+.22*smoothstep(0.,.019,abs(mod(t,.18)-.09));
    colour+=.015*cos(35.*st.y+7.*sin(18.*t));
    colour+=.1*pow(1.-facing,3.);
  } else if(kind==14) {
    colour=vec3(.908,.947,.98)+.047*texture2D(grit,st).r;
  } else {
    if(kind==16){gl_FragColor=vec4(vec3(.52,.536,.55)*up,1.);return;}
    alpha=.046+.33*pow(1.-facing,3.);
    colour=vec3(.69,.84,.93);
  }
  gl_FragColor=vec4(colour,alpha);
}
