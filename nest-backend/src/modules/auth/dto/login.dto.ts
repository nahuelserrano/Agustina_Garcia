import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Ingresá un email válido.' })
  email!: string;

  @IsString()
  @MinLength(1, { message: 'Ingresá tu contraseña.' })
  password!: string;
}
