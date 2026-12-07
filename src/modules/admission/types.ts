/** @format */
import { Gender, Religion, BloodGroup, GuardianRelation, PaymentMethod } from "../../generated/prisma/enums";

export interface CreateAdmissionInput {
    name: string;
    nameBn?: string;
    birthRegNo?: string;
    nid?: string;
    gender: Gender;
    religion?: Religion;
    bloodGroup?: BloodGroup;
    dateOfBirth?: Date;
    photo?: string;
    address?: string;
    previousSchool?: string;
    desiredClassId: string;
    guardianName: string;
    guardianPhone: string;
    guardianRelation?: GuardianRelation;
    admissionFee?: number;
}

export interface UpdateAdmissionInput {
    name?: string;
    nameBn?: string;
    birthRegNo?: string;
    nid?: string;
    gender?: Gender;
    religion?: Religion;
    bloodGroup?: BloodGroup;
    dateOfBirth?: Date;
    photo?: string;
    address?: string;
    previousSchool?: string;
    desiredClassId?: string;
    guardianName?: string;
    guardianPhone?: string;
    guardianRelation?: GuardianRelation;
    admissionFee?: number;
}

export interface AdmitApplicationInput {
    sectionId: string;
    password: string;
    feePaidAmount?: number;
    paymentMethod?: PaymentMethod;
    transactionId?: string;
}

export interface RejectApplicationInput {
    rejectReason: string;
}

export interface ListAdmissionsQuery {
    page: number;
    limit: number;
    search?: string;
    status?: "APPLIED" | "ADMITTED" | "REJECTED";
    desiredClassId?: string;
}
