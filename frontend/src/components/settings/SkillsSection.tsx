
import { useMemo, useState } from "react";
import { Search, X, Plus } from "lucide-react";
import SettingsCard from "./SettingsCard";
import { skillCategories } from "../../features/settings/skills/skillOptions";

interface SkillsSectionProps {
  skills: string[];
  onSkillsChange: (skills: string[]) => void;
}

function SkillsSection({
  skills,
  onSkillsChange,
}: SkillsSectionProps) {
  const [search, setSearch] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const filteredCategories = useMemo(() => {
    return skillCategories
      .map((category) => ({
        ...category,
        skills: category.skills.filter(
          (skill) =>
            skill.toLowerCase().includes(search.toLowerCase()) &&
            !skills.some(
              (selected) =>
                selected.toLowerCase() === skill.toLowerCase()
            )
        ),
      }))
      .filter((category) => category.skills.length > 0);
  }, [search, skills]);

  const addSkill = (skill: string) => {
    if (skills.length >= 50) return;

    onSkillsChange([...skills, skill]);
    setSearch("");
    setIsOpen(false);
  };

  const removeSkill = (skill: string) => {
    onSkillsChange(skills.filter((item) => item !== skill));
  };

  return (
    <SettingsCard
      title="Skills"
      description="Add the technical skills and competencies you possess."
    >
      <div className="space-y-4">
        <div className="relative">
          <div className="flex items-center gap-3 rounded-lg border border-gray-200 px-4 py-3 focus-within:border-[#006D77] focus-within:ring-2 focus-within:ring-[#006D77]/10">
            <Search size={18} className="text-gray-400" />

            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setIsOpen(true);
              }}
              onFocus={() => setIsOpen(true)}
              placeholder="Search skills..."
              className="w-full text-sm outline-none"
            />
          </div>

          {isOpen && (
            <div className="absolute z-20 mt-2 max-h-72 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white p-2 shadow-lg">
              {filteredCategories.length > 0 ? (
                filteredCategories.map((category) => (
                  <div key={category.name} className="mb-3">
                    <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                      {category.name}
                    </p>

                    {category.skills.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onClick={() => addSkill(skill)}
                        className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-gray-700 hover:bg-[#E6F1F1] hover:text-[#006D77]"
                      >
                        {skill}
                        <Plus size={16} />
                      </button>
                    ))}
                  </div>
                ))
              ) : (
                <p className="px-3 py-4 text-center text-sm text-gray-400">
                  No matching skills found.
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-medium text-gray-700">
              Your selected skills
            </p>

            <span className="text-xs text-gray-400">
              {skills.length}/50
            </span>
          </div>

          <div className="flex min-h-12 flex-wrap gap-2">
            {skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E6F1F1] px-3 py-2 text-sm font-medium text-[#006D77]"
              >
                {skill}

                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  aria-label={`Remove ${skill}`}
                  className="hover:text-red-600"
                >
                  <X size={15} />
                </button>
              </span>
            ))}

            {skills.length === 0 && (
              <p className="text-sm text-gray-400">
                No skills added yet.
              </p>
            )}
          </div>
        </div>

        {skills.length >= 50 && (
          <p className="text-xs text-amber-600">
            You've reached the maximum of 50 skills.
          </p>
        )}
      </div>
    </SettingsCard>
  );
}

export default SkillsSection;
