import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import visitorURL from '../assets/visitor/visitor.glb?url'

export async function visitor() {
  const gltf = await new GLTFLoader().loadAsync(visitorURL)
  return gltf.scene
}
