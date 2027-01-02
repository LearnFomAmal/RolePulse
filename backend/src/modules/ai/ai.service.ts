import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { z } from "zod";
import Application from "../applications/applications.model.js";
import { ApplicationServiceError } from "../applications/applications.service.js";
import User from "../users/users.model.js";
import AiUsage from "./ai-usage.model.js";
import { canonicalizeSkill, SKILL_ALIAS_MAP_VERSION } from "./skill-aliases.js";

const PROMPT_VERSION = "required-skills-v1";
const MATCHING_VERSION = "normalized-alias-aware-v2";
const FREE_LIMIT = 3;
const PRO_LIMIT = 50;
const MAX_ATTEMPTS = 3;
const REQUEST_TIMEOUT_MS = 25_000;
const OVERALL_DEADLINE_MS = 70_000;

export class AiServiceError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "AiServiceError";
  }
}

const requiredSkillsSchema = z.object({
  requiredSkills: z.array(z.string().trim().min(1).max(80)).min(1).max(50),
}).strict().superRefine((value, ctx) => {
  const normalized = value.requiredSkills.map(canonicalizeSkill);
  if (new Set(normalized).size !== normalized.length) {
    ctx.addIssue({ code: "custom", path: ["requiredSkills"], message: "Duplicate skills are not allowed." });
  }
});

function normalizeSkill(value: string): string {
  return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

export type Plan = "free" | "pro";
export interface Quota { plan: Plan; used: number; limit: number; remaining: number }

function getPlan(proExpiresAt: Date | null | undefined, now: Date): Plan {
  return proExpiresAt && proExpiresAt.getTime() > now.getTime() ? "pro" : "free";
}

function quotaFor(plan: Plan, used: number): Quota {
  const limit = plan === "pro" ? PRO_LIMIT : FREE_LIMIT;
  return { plan, used, limit, remaining: Math.max(0, limit - used) };
}

function utcMonth(now: Date): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

async function currentUsed(userId: Types.ObjectId, month: string): Promise<number> {
  const doc = await AiUsage.findOne({ userId, month }).select("used").lean();
  return doc?.used ?? 0;
}

export async function getCurrentQuota(userIdValue: string): Promise<{ month: string } & Quota> {
  const now = new Date();
  const user = await User.findById(userIdValue).select("proExpiresAt").lean();
  if (!user) throw new AiServiceError("User account no longer exists.", 401, "USER_NOT_FOUND");
  const month = utcMonth(now);
  const plan = getPlan(user.proExpiresAt, now);
  return { month, ...quotaFor(plan, await currentUsed(new Types.ObjectId(userIdValue), month)) };
}

async function reserveCredit(userId: Types.ObjectId, month: string, limit: number): Promise<number> {
  try {
    const usage = await AiUsage.findOneAndUpdate(
      { userId, month, used: { $lt: limit } },
      { $inc: { used: 1 }, $setOnInsert: { userId, month } },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );
    if (usage) return usage.used;
  } catch (error) {
    // A competing first request may win the unique insert. Retry as a guarded update.
    if (!(error && typeof error === "object" && "code" in error && error.code === 11000)) throw error;
  }
  const usage = await AiUsage.findOneAndUpdate(
    { userId, month, used: { $lt: limit } },
    { $inc: { used: 1 } },
    { new: true, runValidators: true }
  );
  if (!usage) throw new AiServiceError("No AI analyses remain this month.", 429, "AI_QUOTA_EXCEEDED");
  return usage.used;
}

async function refundCredit(userId: Types.ObjectId, month: string): Promise<void> {
  await AiUsage.findOneAndUpdate({ userId, month, used: { $gt: 0 } }, { $inc: { used: -1 } }, { runValidators: true });
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const retryableStatus = (status: number) => status === 429 || status >= 500;

async function requestSkills(jobDescription: string): Promise<string[]> {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL;
  if (!apiKey || !model) throw new AiServiceError("AI provider is not configured.", 503, "AI_PROVIDER_UNAVAILABLE");
  const deadline = Date.now() + OVERALL_DEADLINE_MS;
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Math.min(REQUEST_TIMEOUT_MS, remaining));
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 1_000,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: 'Extract only technical and professional skills explicitly required or requested in the job description. Do not infer skills. Return only JSON in this shape: {"requiredSkills":["React"]}. If none are identifiable, return {"requiredSkills":[]}.' },
            { role: "user", content: jobDescription },
          ],
        }),
      });
      if (!response.ok) {
        if (!retryableStatus(response.status)) throw new AiServiceError("AI provider rejected the request.", 502, "AI_PROVIDER_REQUEST_REJECTED");
        const retryAfter = Number(response.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1_000 : 250 * 2 ** attempt + Math.random() * 250;
        if (attempt < MAX_ATTEMPTS - 1 && Date.now() + Math.min(wait, 15_000) < deadline) await sleep(Math.min(wait, 15_000));
        continue;
      }
      let payload: unknown;
      try { payload = await response.json(); }
      catch { throw new AiServiceError("AI provider returned an invalid response.", 502, "AI_INVALID_RESPONSE"); }
      const content = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string() }) })).min(1) }).safeParse(payload);
      if (!content.success) throw new AiServiceError("AI provider returned an invalid response.", 502, "AI_INVALID_RESPONSE");
      let json: unknown;
      try { json = JSON.parse(content.data.choices[0]!.message.content); }
      catch { throw new AiServiceError("AI provider returned an invalid response.", 502, "AI_INVALID_RESPONSE"); }
      const parsed = requiredSkillsSchema.safeParse(json);
      if (!parsed.success) {
        if (z.object({ requiredSkills: z.array(z.unknown()) }).safeParse(json).success) {
          const raw = (json as { requiredSkills: unknown[] }).requiredSkills;
          if (raw.length === 0) throw new AiServiceError("No identifiable required skills were found in the job description.", 422, "REQUIRED_SKILLS_NOT_FOUND");
        }
        throw new AiServiceError("AI provider returned an invalid response.", 502, "AI_INVALID_RESPONSE");
      }
      return parsed.data.requiredSkills;
    } catch (error) {
      if (error instanceof AiServiceError) throw error;
      if (attempt < MAX_ATTEMPTS - 1) {
        const wait = Math.min(250 * 2 ** attempt + Math.random() * 250, Math.max(0, deadline - Date.now()));
        if (wait > 0) await sleep(wait);
      }
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new AiServiceError("AI provider is temporarily unavailable.", 503, "AI_PROVIDER_UNAVAILABLE");
}

export async function analyzeApplication(userIdValue: string, applicationId: Types.ObjectId) {
  const userId = new Types.ObjectId(userIdValue);
  const now = new Date();
  const month = utcMonth(now);
  const [application, user] = await Promise.all([
    Application.findOne({ _id: applicationId, userId }),
    User.findById(userId).select("skills proExpiresAt"),
  ]);
  if (!application) throw new ApplicationServiceError("Application not found.", 404, "APPLICATION_NOT_FOUND");
  const jobDescription = application.jobDescription?.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!jobDescription) throw new AiServiceError("A job description is required for matching.", 400, "JOB_DESCRIPTION_REQUIRED");
  const skills = user?.skills ?? [];
  if (!skills.some((skill) => skill.trim())) throw new AiServiceError("Add saved skills to your profile before matching.", 400, "USER_SKILLS_REQUIRED");
  const plan = getPlan(user?.proExpiresAt, now);
  const limit = plan === "pro" ? PRO_LIMIT : FREE_LIMIT;
  const normalizedSkills = skills.map((skill) => skill.normalize("NFKC").trim().replace(/\s+/g, " ")).filter(Boolean).sort((a, b) => normalizeSkill(a).localeCompare(normalizeSkill(b)));
  const model = process.env.GROQ_MODEL ?? "";
  const inputHash = createHash("sha256").update(JSON.stringify({ jobDescription: jobDescription.toLocaleLowerCase("en-US"), skills: normalizedSkills.map(normalizeSkill), model, promptVersion: PROMPT_VERSION, matchingVersion: MATCHING_VERSION, aliasMapVersion: SKILL_ALIAS_MAP_VERSION })).digest("hex");
  const cached = application.aiMatch;
  if (cached && cached.inputHash === inputHash) {
    const used = await currentUsed(userId, month);
    return { match: { score: cached.score, matchedSkills: cached.matchedSkills, missingSkills: cached.missingSkills, analyzedAt: cached.analyzedAt, inputHash: cached.inputHash }, quota: quotaFor(plan, used), cached: true };
  }

  await reserveCredit(userId, month, limit);
  try {
    const requiredSkills = await requestSkills(jobDescription);
    const saved = new Set(normalizedSkills.map(canonicalizeSkill));
    const matchedSkills = requiredSkills.filter((skill) => saved.has(canonicalizeSkill(skill)));
    const missingSkills = requiredSkills.filter((skill) => !saved.has(canonicalizeSkill(skill)));
    const analyzedAt = new Date();
    const score = Math.max(0, Math.min(100, Math.round(matchedSkills.length / requiredSkills.length * 100)));
    application.aiMatch = { score, matchedSkills, missingSkills, analyzedAt, inputHash };
    await application.save();
    return { match: application.aiMatch, quota: quotaFor(plan, await currentUsed(userId, month)), cached: false };
  } catch (error) {
    await refundCredit(userId, month);
    throw error;
  }
}
