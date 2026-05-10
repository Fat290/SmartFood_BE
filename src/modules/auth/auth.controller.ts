import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { JwtRefreshGuard } from './guards/jwt-refresh.guard';
import type { Request } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    const user = await this.authService.validateUser(loginDto.email, loginDto.password);
    return this.authService.login(user.id);
  }

  // Authorization: Bearer <refreshToken>
  @UseGuards(JwtRefreshGuard)
  @Post('refresh')
  async refresh(@Req() req: Request & { user: { id: string } }) {
    const refreshToken = req.headers.authorization!.split(' ')[1];
    return this.authService.refreshTokens(req.user.id, refreshToken);
  }

  // Authorization: Bearer <refreshToken>
  @UseGuards(JwtRefreshGuard)
  @Post('logout')
  async logout(@Req() req: Request & { user: { id: string } }) {
    const refreshToken = req.headers.authorization!.split(' ')[1];
    return this.authService.logout(refreshToken);
  }
}
