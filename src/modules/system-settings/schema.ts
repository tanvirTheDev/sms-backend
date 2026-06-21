import { z } from 'zod';

const SMS_PROVIDERS = ['SSL_WIRELESS', 'BANGLALINK_BT', 'ROBI_AXIATA', 'CUSTOM'] as const;
const STORAGE_PROVIDERS = ['local', 's3', 'spaces'] as const;

const systemSettingsShape = z.object({
  // Trial / Onboarding
  trialDays: z.number().int().min(1).max(365).optional(),
  trialSmsQuota: z.number().int().min(0).optional(),
  autoExpireTrials: z.boolean().optional(),

  // Subscription pricing
  basicPlanMonthlyPrice: z.number().positive().optional(),
  standardPlanMonthlyPrice: z.number().positive().optional(),
  premiumPlanMonthlyPrice: z.number().positive().optional(),

  // SMS quota per plan
  basicPlanSmsQuota: z.number().int().min(0).optional(),
  standardPlanSmsQuota: z.number().int().min(0).optional(),
  premiumPlanSmsQuota: z.number().int().min(0).optional(),

  // Platform SMS gateway
  platformSmsProvider: z.enum(SMS_PROVIDERS).nullable().optional(),
  platformSmsSenderId: z.string().max(20).nullable().optional(),

  // File / Storage
  maxUploadSizeMb: z.number().int().min(1).max(100).optional(),
  allowedFileTypes: z.array(z.string().toLowerCase()).min(1).optional(),
  storageProvider: z.enum(STORAGE_PROVIDERS).optional(),
  cdnBaseUrl: z.string().url().nullable().optional(),

  // Maintenance
  maintenanceMode: z.boolean().optional(),
  maintenanceMessage: z.string().max(500).nullable().optional(),
  maintenanceAllowAdmin: z.boolean().optional(),

  // Platform info
  platformName: z.string().min(1).max(100).optional(),
  platformUrl: z.string().url().optional(),
  supportEmail: z.string().email().optional(),
  supportPhone: z.string().nullable().optional(),
}).refine(
  (d) => {
    // Plan pricing must be ascending if all three provided
    const { basicPlanMonthlyPrice: b, standardPlanMonthlyPrice: s, premiumPlanMonthlyPrice: p } = d;
    if (b != null && s != null && b >= s) return false;
    if (s != null && p != null && s >= p) return false;
    return true;
  },
  { message: 'Plan prices must be ascending: basic < standard < premium' },
).refine(
  (d) => {
    // SMS quotas must be ascending if all three provided
    const { basicPlanSmsQuota: b, standardPlanSmsQuota: s, premiumPlanSmsQuota: p } = d;
    if (b != null && s != null && b >= s) return false;
    if (s != null && p != null && s >= p) return false;
    return true;
  },
  { message: 'SMS quotas must be ascending: basic < standard < premium' },
);

// GET /system/settings
export const getSystemSettingsSchema = z.object({});

// PATCH /system/settings
export const updateSystemSettingsSchema = z.object({
  body: systemSettingsShape,
});

// PATCH /system/settings/maintenance
export const toggleMaintenanceSchema = z.object({
  body: z.object({
    maintenanceMode: z.boolean(),
    maintenanceMessage: z.string().max(500).nullable().optional(),
    maintenanceAllowAdmin: z.boolean().optional(),
  }),
});

export type UpdateSystemSettingsInput = z.infer<typeof updateSystemSettingsSchema>['body'];
export type ToggleMaintenanceInput = z.infer<typeof toggleMaintenanceSchema>['body'];