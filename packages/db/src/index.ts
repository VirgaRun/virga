import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export * from "./protection";
export * from "./schema";
export * from "./store";
export { schema };

export type Db = ReturnType<typeof createDb>;

export function createDb(d1: D1Database) {
  return drizzle(d1, { schema });
}
