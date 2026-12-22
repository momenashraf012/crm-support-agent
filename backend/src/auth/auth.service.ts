import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.js';
import { hashPassword, verifyPassword } from './password.js';

@Injectable()
export class AuthService {
  private readonly dummyHash = hashPassword('no-such-user');

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string) {
    const passwordHash = await this.users.findPasswordHash(email);
    // بنحسب hash حتى لو الإيميل مش موجود، عشان الوقت ما يكشفش مين مسجل عندنا
    const valid = await verifyPassword(
      password,
      passwordHash ?? (await this.dummyHash),
    );
    const user = await this.users.findByEmail(email);
    if (!passwordHash || !valid || !user) {
      throw new UnauthorizedException('Wrong email or password');
    }
    return { accessToken: await this.jwt.signAsync({ sub: user.id }), user };
  }
}
