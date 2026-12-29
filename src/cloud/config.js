// Injected by tools/build.mjs from a public GitHub Actions variable.
const config=typeof __SHORTFUSE_CLOUD__==='undefined'?null:__SHORTFUSE_CLOUD__;
export const firebaseConfig=config?.firebase||{};
export const workerURL=config?.workerURL;
export const configured=Boolean(config);
