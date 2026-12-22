import { Module } from '@nestjs/common';
import { SkillRegistryService } from './skill-registry.service.js';

@Module({ providers: [SkillRegistryService], exports: [SkillRegistryService] })
export class SkillsModule {}
