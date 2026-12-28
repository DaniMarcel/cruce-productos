import * as module from "node:module";
import { resolve } from "./resolve.mjs";

// Node 22.13 y 22.14 solo ofrecen el registro asíncrono de módulos.
if (module.registerHooks) module.registerHooks({ resolve });
else module.register("./resolve.mjs", import.meta.url);
