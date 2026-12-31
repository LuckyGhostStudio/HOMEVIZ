attribute float kind, beam;
uniform bool finished;
varying vec3 coord, N;
varying vec2 atlasUV;
varying float materialID;
void main(){
  N=normal;
  atlasUV=uv;
  materialID=finished && beam>.5 ? -1. : kind;
  coord=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}
