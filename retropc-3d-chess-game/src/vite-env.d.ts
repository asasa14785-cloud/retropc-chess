/// <reference types="vite/client" />
/// <reference types="@react-three/fiber" />

declare module "*?worker&inline" {
  const workerConstructor: new () => Worker;
  export default workerConstructor;
}

declare module "*.jpg" {
  const src: string;
  export default src;
}
declare module "*.svg" {
  const src: string;
  export default src;
}
