varying vec3 ray;
uniform sampler2D sky;
void main(){
  vec3 d=normalize(ray);
  vec2 uv=vec2(atan(-d.x,d.z)*.15915494+.353,asin(d.y)*.245+.502);
  vec3 c=texture2D(sky,uv).rgb;
  c=mix(vec3(dot(c,vec3(.24,.62,.14))),c,.64);
  c=mix(c,vec3(.84,.90,.98),.16);
  c=1.-pow(1.-c,vec3(1.54));
  // Approximate the ribbon-window office block opposite the north windows.
  if(d.z<-.25){
    vec2 p=cameraPosition.xy-d.xy*(52.+cameraPosition.z)/d.z;
    if(p.x>12.&&p.x<54.&&p.y<10.6&&p.y>-15.){
      vec2 grid=fract((p+vec2(-12.,15.))/vec2(1.56,3.61));
      float shade=fract(sin(dot(floor(p/vec2(1.56,3.61)),vec2(73.2,23.4)))*731.);
      c=vec3(.44,.55,.63)+.24*c+shade*.087;
      if(grid.y<.31||grid.y>.965||grid.x<.046)c=vec3(.87,.88,.88);
      if(grid.y>.92&&grid.y<.965)c=vec3(.51,.57,.61);
    }
  }
  gl_FragColor=vec4(c,1.);
}
