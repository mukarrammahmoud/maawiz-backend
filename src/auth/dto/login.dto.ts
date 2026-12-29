import { IsString, MinLength } from 'class-validator';
import { IsNineDigitPhone } from '../../common/decorators/phone.decorator.js';

export class LoginDto {
    @IsNineDigitPhone()
    phone!: string;

    @IsString()
    @MinLength(6)
    password!: string;
}
