export interface SystemSettingsResponse {
  id: string;

  // Trial / Onboarding
  trialDays: number;
  trialSmsQuota: number;
  autoExpireTrials: boolean;

  // Subscription pricing (BDT)
  basicPlanMonthlyPrice: number;
  standardPlanMonthlyPrice: number;
  premiumPlanMonthlyPrice: number;

  // SMS quota per plan
  basicPlanSmsQuota: number;
  standardPlanSmsQuota: number;
  premiumPlanSmsQuota: number;

  // Platform SMS gateway
  platformSmsProvider: string | null;
  platformSmsSenderId: string | null;

  // File / Storage
  maxUploadSizeMb: number;
  allowedFileTypes: string[];
  storageProvider: string;
  cdnBaseUrl: string | null;

  // Maintenance
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
  maintenanceAllowAdmin: boolean;

  // Platform info
  platformName: string;
  platformUrl: string;
  supportEmail: string;
  supportPhone: string | null;

  updatedAt: Date;
}