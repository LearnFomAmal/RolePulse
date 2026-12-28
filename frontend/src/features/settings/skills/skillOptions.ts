
export interface SkillCategory {
  name: string;
  skills: string[];
}

export const skillCategories: SkillCategory[] = [
  {
    name: "Programming Languages",
    skills: [
      "JavaScript",
      "TypeScript",
      "Python",
      "Java",
      "C",
      "C++",
      "C#",
      "Go",
      "Rust",
      "PHP",
      "Ruby",
      "Kotlin",
      "Swift",
    ],
  },
  {
    name: "Frontend Development",
    skills: [
      "HTML",
      "CSS",
      "React",
      "Next.js",
      "Angular",
      "Vue.js",
      "Svelte",
      "Tailwind CSS",
      "Bootstrap",
      "Redux Toolkit",
    ],
  },
  {
    name: "Backend Development",
    skills: [
      "Node.js",
      "Express.js",
      "NestJS",
      "Django",
      "Flask",
      "Spring Boot",
      "ASP.NET Core",
      "REST APIs",
      "GraphQL",
    ],
  },
  {
    name: "Databases",
    skills: [
      "MongoDB",
      "PostgreSQL",
      "MySQL",
      "SQLite",
      "Redis",
      "Firebase",
      "Supabase",
    ],
  },
  {
    name: "Tools & Technologies",
    skills: [
      "Git",
      "GitHub",
      "Docker",
      "Kubernetes",
      "AWS",
      "Azure",
      "Postman",
      "Linux",
      "Jenkins",
    ],
  },
  {
    name: "Computer Science Concepts",
    skills: [
      "Data Structures",
      "Algorithms",
      "Object-Oriented Programming",
      "Operating Systems",
      "Computer Networks",
      "Database Management Systems",
      "System Design",
    ],
  },
];
