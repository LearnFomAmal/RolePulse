import type { RequestHandler } from "express";
import { z } from "zod";

export const validateBody = (
  schema: z.ZodType
): RequestHandler => {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // Replace request body with validated and transformed data.
    req.body = result.data;

    next();
  };
};

export const validateQuery = (schema: z.ZodType): RequestHandler => (req, res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    });
  }
  res.locals.validatedQuery = result.data;
  next();
};

export const validateParams = (schema: z.ZodType): RequestHandler => (req, res, next) => {
  const result = schema.safeParse(req.params);
  if (!result.success) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: result.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message })),
    });
  }
  res.locals.validatedParams = result.data;
  next();
};
