declare namespace Cloudflare {
  interface Env {
    SANDTRAY_ROOMS: DurableObjectNamespace<import('./src/index').SandtrayRoom>;
    ALLOWED_ORIGIN?: string;
  }
}
interface Env extends Cloudflare.Env {}
