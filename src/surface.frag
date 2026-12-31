uniform bool finished;
uniform float daylight;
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
  bool landing=coord.z<.61&&coord.x<5.4;
  int kind=int(materialID+.5);
  vec3 colour;
  float alpha=1.;
  if(kind<9){
    vec3 lm=texture2D(atlas,atlasUV).rgb;
    float grains=texture2D(grit,st*.425).g-.477;
    float smudge=texture2D(skim,st*.254).r-.536;
    // Continue the wall paint across recessed lintels and exposed beam returns.
    // Keep the original concrete imprints and service marks in survey mode.
    if (materialID<0.) {
      vec3 paint=vec3(.956,.922,.861)*(.976+.086*grains+.052*smudge);
      vec3 incident=.51+.66*lm;
      gl_FragColor=vec4(paint*clamp(incident,.45,1.026)*brightness,1.);
      return;
    }
    vec3 earth=texture2D(dust,st*.357).rgb;
    float stain=earth.g-.351;
    float form=texture2D(formwork,st*.326).r-.635;
    float grey=1.;
    vec3 tint=vec3(1.016,.999,.975);
    if(kind<2){
      // Cast concrete soffits and shear walls.
      grey=1.02+form*1.4+.46*stain+.22*grains;
      if(n.y<.5){
        // Imprints on the concrete return around the lift core.
        grey+=.47*grains+.97*min(0.,smudge+.03);
        grey-=.115*edge(st.y+.017,.57,.009);
      }
      if(N.y<-.5&&landing){
        // Taped joints on the unfinished entrance soffit.
        float joint=max(edge(st.x-.25,1.22,.09),edge(st.y+.24,1.2,.097));
        grey=.98+.07*smudge+.34*joint;
        // Paired rows of light filler over screws in the gypsum soffit.
        vec2 screw=mod(st-vec2(.25,.08)+vec2(.305,.105),vec2(.61,.21))-vec2(.305,.105);
        grey+=.32*(1.-smoothstep(.012,.024+.004*grains,length(screw)));
        float drill=length(vec2(mod(coord.x-.6,1.78)-.89,coord.z+.86));
        grey*=.10+.9*smoothstep(.066,.073,drill);
      }
      float joint=max(edge(st.x+.23,1.22,.009),edge(st.y+.38,2.44,.008));
      grey+=.065*joint;
      tint=vec3(1.05,1.01,.946);
    } else if(kind<4 || kind==5 || kind==6) {
      grey=.90+stain*1.42+grains*.58+smudge*.48;
      if(kind==2) {
        grey=1.06+grains*.34+stain*.47+.022*sin(st.x*714.)*max(0.,1.-fwidth(st.x)*160.);
        if(coord.y>.4) grey+=grains*.81+form*.56+smudge*.29;
      }
      if(kind==5) grey=.78+grains*1.3+stain*.95;
      if(kind==6) grey=.52+grains*.72+stain*.8;
      tint=vec3(1.042,1.,.945)+.28*(earth-earth.g);
      grey+=.105*pow(1.-facing,3.);
    } else if(kind==4){
      grey=1.06+.53*smudge+.44*grains+.32*stain;
      bool wet=(coord.x>5.46&&coord.x<7.44&&coord.z<2.94)||(coord.x>13.66&&coord.z<1.54);
      if(wet)grey+=.83*grains+.22*form;
      if(coord.x>7.55 && coord.x<10.45 && coord.z<.39)grey=1.27+.27*grains+.25*smudge;
      // Mortar darkens at the base, with faint site datum lines.
      float foot=1.-smoothstep(.01,max(.02,.155+grains*.19),coord.y);
      grey-=foot*(.09+.26*abs(grains));
      float ref=abs(coord.y-1.025);
      grey-=.17*(1.-smoothstep(.0,.002+fwidth(coord.y),ref))*step(5.35,coord.x)*(wet?0.:1.);
      if(n.y<.5 && coord.x>7.61 && !wet && coord.z>.63 && coord.z<7.32){
        float d=length(vec2(mod(st.x+.18,2.65)-1.325,ref));
        tint=mix(vec3(.72,.24,.21),tint,smoothstep(.014,.022,d));
      }
      if(coord.y<0.)grey*=.65;
    } else if(kind==7) {
      grey=1.09-.13*max(edge(st.x,.9,.002),edge(st.y,.45,.002))+.085*smudge;
      if(coord.y>2.675 && coord.y<2.703 && n.y<.5)tint=vec3(1.,.7,.23);
    } else {
      tint=vec3(.69,.89,.86);grey=.98+grains+.41*stain;
      float dist=min(min(abs(coord.x-1.69),abs(coord.x-5.12)),min(abs(coord.z+1.72),abs(coord.z-.46)));
      tint=mix(vec3(.87,.47,.42),tint,smoothstep(.012,.024,dist+grains*.008));
    }
    // Sleeve penetrations above the doors and at the back of the kitchen.
    if (coord.y>2.31 && n.y<.5) {
      float d=min(length(coord-vec3(1.388,2.47,3.80)),length(coord-vec3(10.60,2.56,3.80)));
      d=min(d,length(coord-vec3(10.73,2.655,2.815)));
      d=min(d,length(coord-vec3(10.27,2.615,2.815)));
      d=min(d,length(coord-vec3(15.80,2.54,1.34)));
      grey*=.17+.83*smoothstep(.038,.053,d+.005*grains);
    }
    // Light map stores sqrt(irradiance). Soft rolloff preserves bright concrete.
    // The kitchen and exterior have very different ambient levels.
    // Preserve the shadow in the recess when looking in from a bright area.
    float kitchen=(1.-smoothstep(1.65,1.88,coord.x))*smoothstep(3.65,3.87,coord.z)*(1.-smoothstep(7.29,7.40,coord.z));
    float indoor=smoothstep(.44,1.03,cameraPosition.z)*(1.-smoothstep(7.15,7.9,cameraPosition.z));
    float exposure=mix(.87,1.16,indoor);
    exposure+=.11*smoothstep(7.35,9.1,cameraPosition.x)*indoor;
    exposure-=.31*kitchen*smoothstep(1.70,3.0,cameraPosition.x);
    vec3 lit=lm*2.10*brightness*exposure;
    colour=lit/(1.005+.38*lit)*clamp(grey,.39,1.4)*tint;
  } else if(kind==9||kind==10){
    colour=vec3(.190,.199,.212)*up+vec3(.11)*pow(1.-facing,3.);
    if(kind==10)colour+=.076;
    if(kind==10 && coord.z>.52 && coord.z<.56 && coord.x>2.29 && coord.x<3.25)
      colour=vec3(.54,.53,.512)+.036*sin(.9*coord.x+coord.y);
  } else if(kind==11) {
    colour=vec3(.67,.655,.629)*(.72+.21*N.x+.10*N.z+.20*N.y);
  } else if(kind==12)colour=vec3(.11,.34,.46);
  else if(kind==13) {
    float highlight=.065*pow(1.-facing,3.)+.19*max(0.,N.y);
    float contact=smoothstep(.094,.17,coord.y);
    colour=vec3(.13,.156,.19)*(.86+.16*N.x+.09*N.z)+highlight;
    colour*=.75+.25*contact;
  } else if(kind==17) {
    colour=vec3(.39,.416,.433)*up;
  } else if(kind==18) {
    float mortar=texture2D(skim,st*.78).r-.54;
    colour=vec3(.706,.698,.669)*(.87+.14*N.y+.07*N.z-.035*N.x+.37*mortar);
    if (coord.z<0.4||coord.z>7.43) colour*=1.19;
  } else if(kind==19) {
    colour=vec3(.087,.093,.10)*up+.06*pow(1.-facing,2.);
  } else if(kind==20) {
    colour=vec3(.49,.172,.135)*up;
  } else if(kind==14) {
    float glow=smoothstep(.90,1.76,coord.y);
    colour=mix(vec3(.77,.811,.833),vec3(.98,.99,1.),glow)+.028*texture2D(grit,st).r;
  } else {
    if(kind==16){gl_FragColor=vec4(vec3(.52,.536,.55)*up,1.);return;}
    alpha=.046+.33*pow(1.-facing,3.);
    colour=vec3(.69,.84,.93);
  }
  if(finished)colour*=.46+.54*daylight;
  gl_FragColor=vec4(colour,alpha);
}
