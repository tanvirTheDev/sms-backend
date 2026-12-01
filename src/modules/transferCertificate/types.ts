/** @format */

export type TransferCertificateInput = {
    reason?: string;
    lastClassStudied?: string;
    lastExamResult?: string;
    conductGrade?: string;
    characterIssued?: boolean;
};

export type UpdateTransferStatusInput = {
    status: "ISSUED" | "RECEIVED" | "CANCELLED";
};
