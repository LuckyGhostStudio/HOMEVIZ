attribute float kind;
varying vec3 coord, N;
varying vec2 atlasUV;
varying float materialID;
void main(){
  N=normal;
  atlasUV=uv;
  materialID=kind;
  coord=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
