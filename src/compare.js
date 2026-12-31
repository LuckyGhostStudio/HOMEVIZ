import * as T from 'three'

// Optional local reference images, never fetched from a third-party viewer.
// KRPano faces in front/right/back/left/up/down order, looking along -Z.
export function panorama() {
  const scene = new T.Scene()
  const uniforms = { yaw: { value: 0 } }
  const names = ['front', 'right', 'back', 'left', 'topFace', 'bottomFace']
  for (const name of names) uniforms[name] = { value: null }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.BackSide,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec3 d;
      void main(){
        d=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D front,right,back,left,topFace,bottomFace;
      uniform float yaw;
      varying vec3 d;
      void main(){
        float c=cos(yaw),s=sin(yaw);
        vec3 p=vec3(c*d.x+s*d.z,d.y,s*d.x-c*d.z);
        p/=(2.*max(max(abs(p.x),abs(p.y)),abs(p.z)));
        if(p.z>=.49999)gl_FragColor=texture2D(front,p.xy+.5);
        else if(p.x>=.49999)gl_FragColor=texture2D(right,vec2(-p.z,p.y)+.5);
        else if(p.z<=-.49999)gl_FragColor=texture2D(back,vec2(-p.x,p.y)+.5);
        else if(p.x<=-.49999)gl_FragColor=texture2D(left,p.zy+.5);
        else if(p.y>0.)gl_FragColor=texture2D(topFace,vec2(p.x,-p.z)+.5);
        else gl_FragColor=texture2D(bottomFace,p.xz+.5);
      }`,
  })
  scene.add(new T.Mesh(new T.BoxGeometry(2, 2, 2), material))
  scene.children[0].frustumCulled = false
  let job = 0
  async function load(id, degrees) {
    const key = ++job,
      loader = new T.TextureLoader()
    const images = await Promise.all(window.HOMEVIZ_TOUR[id].map((url) => loader.loadAsync(url)))
    if (job !== key) {
      images.forEach((image) => image.dispose())
      return false
    }
    names.forEach((n, i) => {
      uniforms[n].value?.dispose()
      uniforms[n].value = images[i]
    })
    uniforms.yaw.value = (degrees * Math.PI) / 180
    return true
  }
  return {
    scene,
    load,
    cancel() {
      job++
    },
  }
}
