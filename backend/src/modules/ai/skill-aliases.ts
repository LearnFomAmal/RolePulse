export const SKILL_ALIAS_MAP_VERSION = "skill-aliases-v1";

const normalizeSkill = (skill: string): string =>
  skill.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");

const aliases: Record<string, string> = {
  js: "javascript",
  javascript: "javascript",
  ts: "typescript",
  typescript: "typescript",
  "react.js": "react",
  react: "react",
  "node.js": "node",
  node: "node",
  "express.js": "express",
  express: "express",
  mongo: "mongodb",
  mongodb: "mongodb",
};

export const canonicalizeSkill = (skill: string): string => {
  const normalized = normalizeSkill(skill);
  return aliases[normalized] ?? normalized;
};
