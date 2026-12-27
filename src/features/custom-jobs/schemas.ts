import { z } from 'zod';

export const interviewRoundSchema = z.object({
  round: z.string().trim().min(1, 'Round name required'),
  at: z.string().trim().min(1, 'Date/time required'),
  notes: z.string().trim().optional().nullable(),
});

export const customJobSchema = z.object({
  company: z.string().trim().min(1, 'Company name is required').max(120),
  role: z.string().trim().min(1, 'Role title is required').max(120),
  job_url: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^https?:\/\//i.test(v),
      'Include http:// or https:// in the job link'
    ),
  location: z.string().trim().max(120).optional(),
  salary: z.string().trim().max(80).optional(),
  apply_deadline_at: z.string().trim().optional(),
  applied_date: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Use YYYY-MM-DD format'),
  contact_person: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(2000).optional(),
  resume_version: z.string().trim().max(80).optional(),
  custom_status: z.string().trim().min(1, 'Status is required').max(60),
  is_applied: z.boolean().default(false),
  interview_dates: z.array(interviewRoundSchema).default([]),
});

export type CustomJobFormValues = z.infer<typeof customJobSchema>;
