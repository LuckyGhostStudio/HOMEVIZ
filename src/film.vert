attribute vec2 roll;
varying vec2 sheet, wrap;
varying vec3 pos;
void main(){
  sheet=uv;
  wrap=roll;
  pos=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
