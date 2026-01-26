import { z } from "zod";

export function validateEmail(email: string): boolean {
  const emailSchema = z.string().email();
  return emailSchema.safeParse(email).success;
}

export function validatePath(path: string): boolean {
  return path.length > 0 && path.trim() !== "";
}
