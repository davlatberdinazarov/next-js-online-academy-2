import mongoose from "mongoose";
import { env } from "@/lib/env";

declare global {
  // eslint-disable-next-line no-var
  var __mongooseConn: typeof mongoose | undefined;
  // eslint-disable-next-line no-var
  var __mongooseConnPromise: Promise<typeof mongoose> | undefined;
}

export async function connectToDatabase() {
  if (global.__mongooseConn) {
    return global.__mongooseConn;
  }

  if (!global.__mongooseConnPromise) {
    global.__mongooseConnPromise = mongoose.connect(env.MONGODB_URI, {
      autoIndex: true,
      maxPoolSize: 20,
      minPoolSize: 3,
      serverSelectionTimeoutMS: 5000,
    });
  }

  global.__mongooseConn = await global.__mongooseConnPromise;
  return global.__mongooseConn;
}
