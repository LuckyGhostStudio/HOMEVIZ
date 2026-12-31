// Room light circuits share the day and lamp transport solves. A local
// occlusion mask can darken a window without re-baking the whole apartment.
uniform vec2 circuits[13]; // daylight transmission, lamps
uniform vec4 accent; // TV, reading, pendant, linear
uniform vec4 seats,chairDrift;
uniform float warmth, tableMove, daylight, sunset, computer, hob, detail;
uniform bool minimal;
uniform sampler2D city;
int zone(vec3 q){
  if(q.z>7.4&&q.x<9.)return 3;
  if(q.x<1.8&&q.z>3.)return 4;
  if(q.x>13.6&&q.z<1.6)return 12;
  if(q.x>12.3&&q.z>3.||q.x>13.6)return 11;
  if(q.x>9.&&q.z>4.2)return 9;
  if(q.x>9.&&q.z>=3.)return 8;
  if(q.z>=3.)return 2;
  if(q.x>10.5)return 5;
  if(q.x>7.5)return q.z<.48?7:6;
  if(q.x>5.4)return 10;
  return q.z<.7?0:1;
}
float shadow(vec2 delta,vec2 size,float width){
 return 1.-smoothstep(-.018,width,length(max(abs(delta)-size,vec2(0.))));
}
float contacts(vec2 pt){
 float result=1.;
 if(pt.x>6.45){
    vec2 center=vec2(7.192,(minimal?5.45:5.69)-.38*tableMove);
    vec2 diff=pt-center;
    result-=.26*shadow(diff,vec2(.245,.49),.23)+.16*shadow(diff,vec2(.236,.463),.052);
 }else if(pt.x<4.99){
    for(int i=0;i<4;i++){
      vec2 chair=vec2(3.426+(i<2?-1.:1.)*((minimal?.615:.658)+.45*seats[i]),5.334+(i%2==1?1.:-1.)*(minimal?.362:.381)+chairDrift[i]);
      vec2 q=abs(pt-chair);
      result-=.17*shadow(q,vec2(.11),.27)+.42*shadow(abs(q-vec2(.19)),vec2(.01),.065);
    }
 }
 return max(.38,result);
}
vec3 program(vec2 uv){
 // Art TV, a tranquil, original landscape in layers of mineral colours.
 vec3 col=mix(vec3(.97,.75,.51),vec3(.19,.42,.56),uv.y);
 col+=vec3(.7,.44,.19)*(1.-smoothstep(.069,.074,length((uv-vec2(.67,.69))*vec2(1.78,1.))));
 for(int i=0;i<5;i++){
   float h=float(i);
   float x=uv.x*7.+h*17.;
   float y=.51-.107*h+.097*sin(x)+.045*cos(x*2.3)+.018*sin(x*6.27)+.014*sin(x*10.4);
   col=mix(col,mix(vec3(.52,.51,.51),vec3(.038,.148,.156),h*.25),1.-smoothstep(y,y+.004,uv.y));
 }
 return col;
}
// GGX lobe with Schlick Fresnel and Smith visibility, a broad window emitter
// plus the nearest ceiling cluster. Evaluated only on glossy finishes.
float specular(vec3 N,vec3 V,vec3 L,float roughness,float f0){
 vec3 H=normalize(V+L);
 float NV=abs(dot(N,V))+.001,NL=max(0.,dot(N,L));
 float NH=max(0.,dot(N,H)),VH=max(0.,dot(V,H));
 float a2=pow(roughness,4.),k=.125*pow(roughness+1.,2.);
 float D=a2/(3.14159*pow(NH*NH*(a2-1.)+1.,2.));
 float F=f0+(1.-f0)*pow(max(0.,1.-VH),5.);
 return min(.52,D*F*NL/(4.*mix(NV,1.,k)*mix(NL,1.,k)));
}
