import { Types } from "mongoose";
import { badRequest } from "@/lib/http";

export function toObjectId(value: string, fieldName: string) {
  if (!Types.ObjectId.isValid(value)) {
    throw badRequest(`Invalid ${fieldName}`);
  }
  return new Types.ObjectId(value);
}
