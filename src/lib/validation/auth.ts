import { z } from "zod"

const email = z.email("Please enter a valid email addres");

const password = z
  .string()
  .min(8, "Password must be at least 8 characters long")
  .max(64, "Password cannot exceed 64 characters")
  .regex(/[A-Z]/, "Must contain at least one uppercase letter")
  .regex(/[a-z]/, "Must contain at least one lowercase letter")
  .regex(/[0-9]/, "Must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Must contain at least one special character")
  .refine((val) => !val.includes(" "), "Password cannot contain spaces")

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email,
  password
})

export const loginSchema = z.object({
  email,
  password: z.string().trim().min(1, "Enter your password")
})