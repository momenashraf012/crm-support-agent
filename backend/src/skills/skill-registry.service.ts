import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Injectable } from '@nestjs/common';

export interface Skill {
  name: string;
  description: string;
  instructions: string;
}

/** بيقرا كل ملفات skills/*.md مرة واحدة عند التشغيل. */
@Injectable()
export class SkillRegistryService {
  private readonly skills = loadSkills(join(process.cwd(), 'skills'));

  getAll(): Skill[] {
    return this.skills;
  }

  get(name: string | null): Skill | undefined {
    return this.skills.find((skill) => skill.name === name);
  }
}

function loadSkills(folder: string): Skill[] {
  return readdirSync(folder)
    .filter((file) => file.endsWith('.md'))
    .map((file) => parseSkill(file, readFileSync(join(folder, file), 'utf8')));
}

export function parseSkill(file: string, text: string): Skill {
  // \r? عشان ملفات Windows
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
  const name = match?.[1].match(/^name:\s*(.+?)\s*$/m)?.[1];
  const description = match?.[1].match(/^description:\s*(.+?)\s*$/m)?.[1];
  if (!match || !name || !description) {
    throw new Error(`skills/${file} needs a name and a description at the top`);
  }
  return { name, description, instructions: match[2].trim() };
}
