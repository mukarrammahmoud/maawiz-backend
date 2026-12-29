import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { IsNineDigitPhone } from '../../common/decorators/phone.decorator.js';

export class CreateAuthDto {
    @IsString()
    @IsNotEmpty()
    name!: string;

    @IsNineDigitPhone()
    phone!: string;

    @IsString()
    @MinLength(6)
    password!: string;

    @IsString()
    @IsNotEmpty()
    factoryName!: string;
}
