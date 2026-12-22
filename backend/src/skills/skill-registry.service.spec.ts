import { parseSkill, SkillRegistryService } from './skill-registry.service.js';

describe('skills', () => {
  it('loads the real skill files', () => {
    const names = new SkillRegistryService().getAll().map((s) => s.name);
    expect(names.sort()).toEqual([
      'ticket_overview',
      'ticket_reply',
      'ticket_update',
    ]);
  });

  it('reads Windows line endings', () => {
    expect(
      parseSkill('a.md', '---\r\nname: a\r\ndescription: b\r\n---\r\nSteps'),
    ).toEqual({ name: 'a', description: 'b', instructions: 'Steps' });
  });

  it('explains which file is broken', () => {
    expect(() => parseSkill('bad.md', 'no header')).toThrow('skills/bad.md');
  });
});
