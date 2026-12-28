import { copyFile } from "node:fs/promises";

const bootstrap = new URL("../node_modules/bootstrap/dist/css/bootstrap.min.css", import.meta.url);
const published = new URL("../public/styles/bootstrap.min.css", import.meta.url);
await copyFile(bootstrap, published);

await Promise.all(["three.module.min.js","three.core.min.js"].map(file=>copyFile(
  new URL("../node_modules/three/build/"+file,import.meta.url),
  new URL("../public/"+file,import.meta.url)
)));

await copyFile(new URL("../node_modules/three/LICENSE",import.meta.url),new URL("../public/three.LICENSE.txt",import.meta.url));
