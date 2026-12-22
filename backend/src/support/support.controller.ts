import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { Public } from '../auth/auth-user.js';
import { SupportService } from './support.service.js';

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

const ComplaintSchema = z.object({
  name: text(2, 100),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  company: text(1, 100).optional(),
  subject: text(3, 150),
  description: text(10, 4000),
});

/** الـ endpoints الوحيدة المفتوحة للعملاء من غير login. */
@Public()
@Controller('support/tickets')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  // 5 في الساعة من نفس الجهاز
  @Throttle({ default: { limit: 5, ttl: 60 * 60_000 } })
  @Post()
  submit(
    @Body({ schema: ComplaintSchema }) body: z.infer<typeof ComplaintSchema>,
  ) {
    return this.support.submit(body);
  }

  // 20 في الدقيقة، ضد تخمين الأكواد
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get(':code')
  track(@Param('code') code: string) {
    return this.support.track(code);
  }
}
