import { z } from 'zod';
import { isValidIndianMobile, normalizeIndianPhone } from '../utils/phone.util.js';

const indianPhoneSchema = z
  .string()
  .min(10, 'Enter a valid 10-digit Indian mobile number')
  .refine((value) => isValidIndianMobile(value), {
    message: 'Enter a valid 10-digit Indian mobile number starting with 6–9',
  })
  .transform((value) => normalizeIndianPhone(value));

export const validate = (schema) => (req, res, next) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });

    // Apply parsed values (supports .strict() schemas) to block mass assignment
    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.params !== undefined) Object.assign(req.params, parsed.params);
    if (parsed.query !== undefined) Object.assign(req.query, parsed.query);

    return next();
  } catch (error) {
    return next(error);
  }
};

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Valid email is required'),
    phone: indianPhoneSchema,
    password: z.string().min(8, 'Password must be at least 8 characters'),
    // role_id intentionally omitted from public registration to prevent privilege escalation
  }),
});

export const customerSendOtpSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Valid email is required'),
    phone: indianPhoneSchema,
  }),
});

export const customerRegisterSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Valid email is required'),
    phone: indianPhoneSchema,
    password: z.string().min(8, 'Password must be at least 8 characters'),
    preferred_language: z.enum(['en', 'kn', 'hi']).optional(),
    otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit OTP sent to your email'),
  }),
});

export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().min(2).optional(),
    phone: indianPhoneSchema.optional(),
    preferred_language: z.enum(['en', 'kn', 'hi']).optional(),
    profile_image: z.string().nullable().optional(),
  }),
});

export const socialTicketSchema = z.object({
  body: z.object({
    ticket: z.string().min(16, 'Login ticket is required'),
  }),
});

export const facebookAuthSchema = z.object({
  body: z
    .object({
      code: z.string().min(1).optional(),
      state: z.string().min(8).optional(),
      locale: z.enum(['en', 'kn', 'hi']).optional(),
      next: z.string().optional(),
    })
    .optional()
    .default({}),
});

export const socialLinkSchema = z.object({
  params: z.object({
    provider: z.enum(['google', 'facebook']),
  }),
  body: z
    .object({
      locale: z.enum(['en', 'kn', 'hi']).optional(),
      next: z.string().optional(),
    })
    .optional()
    .default({}),
});

export const loginSchema = z.object({
  body: z
    .object({
      /** Preferred: email or 10-digit Indian mobile */
      identifier: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      password: z.string().min(1, 'Password is required'),
    })
    .superRefine((data, ctx) => {
      const identifier = (data.identifier || data.email || data.phone || '').trim();
      if (!identifier) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Email or phone number is required',
          path: ['identifier'],
        });
        return;
      }
      if (identifier.includes('@')) {
        const emailCheck = z.string().email().safeParse(identifier);
        if (!emailCheck.success) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Enter a valid email address',
            path: ['identifier'],
          });
        }
        return;
      }
      if (!isValidIndianMobile(identifier)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Enter a valid 10-digit Indian mobile number',
          path: ['identifier'],
        });
      }
    })
    .transform((data) => {
      const raw = (data.identifier || data.email || data.phone || '').trim();
      const identifier = raw.includes('@') ? raw.toLowerCase() : normalizeIndianPhone(raw);
      return {
        identifier,
        password: data.password,
      };
    }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: z.string().email('Valid email is required'),
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Reset token is required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
  }),
});

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
});

export default {
  validate,
  registerSchema,
  customerSendOtpSchema,
  customerRegisterSchema,
  updateProfileSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  refreshTokenSchema,
  socialTicketSchema,
  facebookAuthSchema,
  socialLinkSchema,
};
