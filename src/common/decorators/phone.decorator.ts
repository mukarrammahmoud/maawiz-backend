import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';

function normalizePhone(value: unknown): unknown {
    if (typeof value !== 'string') {
        return value;
    }

    let cleaned = value.trim().replace(/[\s-]/g, '');

    if (cleaned.startsWith('+967')) {
        cleaned = cleaned.slice(4);
    } else if (cleaned.startsWith('967') && cleaned.length === 12) {
        cleaned = cleaned.slice(3);
    }

    return cleaned;
}

export function IsNineDigitPhone() {
    return applyDecorators(
        Transform(({ value }) => normalizePhone(value)),
        IsString({ message: 'phone must be a string' }),
        IsNotEmpty({ message: 'phone is required' }),
        Length(9, 9, { message: 'phone must be exactly 9 digits' }),
        Matches(/^(77|73|71)[0-9]{7}$/, {
            message: 'phone must start with 77, 73, or 71 and contain 9 digits',
        }),
    );
}
