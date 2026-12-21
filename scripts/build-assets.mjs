import { copyFile } from "node:fs/promises";

const bootstrap = new URL("../node_modules/bootstrap/dist/css/bootstrap.min.css", import.meta.url);
const published = new URL("../public/styles/bootstrap.min.css", import.meta.url);
await copyFile(bootstrap, published);
