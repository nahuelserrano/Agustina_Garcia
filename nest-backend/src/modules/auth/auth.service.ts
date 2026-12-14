import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuthUserPayload {
  sub: number;
  email: string;
  name: string;
}

export const AUTH_COOKIE_NAME = 'ag_admin_session';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async validateAndSign(email: string, password: string): Promise<{
    token: string;
    user: { id: number; email: string; name: string };
  }> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas.');
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('Credenciales inválidas.');
    }

    const payload: AuthUserPayload = {
      sub: user.id,
      email: user.email,
      name: user.name,
    };

    const token = await this.jwtService.signAsync(payload);

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    };
  }

  async verifyToken(token: string): Promise<AuthUserPayload> {
    try {
      return await this.jwtService.verifyAsync<AuthUserPayload>(token);
    } catch {
      throw new UnauthorizedException('Sesión inválida o expirada.');
    }
  }
}
