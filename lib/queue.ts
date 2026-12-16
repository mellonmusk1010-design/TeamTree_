import { Queue } from "bullmq";
import { judgeEnabled } from "./mode";
export const queueName = "teamtree-submissions";
export const pulseKey = "teamtree:worker-ready";
export function redisConnection() {
  const url = new URL(process.env.REDIS_URL!);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: decodeURIComponent(url.username) || undefined,
    password: decodeURIComponent(url.password) || undefined,
    db: Number(url.pathname.slice(1) || 0),
    ...(url.protocol === "rediss:" ? { tls: {} } : {}),
    connectTimeout: 2500,
  };
}
let queue: Queue | undefined;
export function jobs() {
  if (!queue) {
    queue = new Queue(queueName, {
      connection: {
        ...redisConnection(),
        enableOfflineQueue: false,
        maxRetriesPerRequest: 1,
      },
    });
    queue.on("error", () => {});
  }
  return queue;
}
export async function judgeReady() {
  if (
    !judgeEnabled() ||
    !process.env.REDIS_URL ||
    !process.env.DATABASE_URL
  )
    return false;
  try {
    return await Promise.race([
      jobs()
        .client.then((client) => client.get(pulseKey))
        .then((v) => v === "1"),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 2500)),
    ]);
  } catch {
    return false;
  }
}
