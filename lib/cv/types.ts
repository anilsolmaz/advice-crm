// lib/cv/types.ts
import type { CvWorkExperienceItem, CvLanguageItem } from "@/actions/portal/cv";

export interface ExecutiveCvData {
  studentId: string;
  fullName: string;
  email: string;
  termYear: number;
  phone: string;
  whatsappSkypeId: string;
  avatarUrl: string | null;
  gender: string;
  dateOfBirth: string;
  nationality: string;
  placeOfBirth: string;
  city: string;
  country: string;
  district: string;
  postalCode: string;
  addressLine1: string;
  smokes: "YES" | "NO" | "";
  canSwim: "YES" | "NO" | "";
  hasDriversLicense: "YES" | "NO" | "";
  availableFrom: string;
  availableUntil: string;
  desiredPosition: string;
  desiredLocation: string;
  lengthOfStay: string;
  workExperiences: CvWorkExperienceItem[];
  universityName: string;
  fieldOfStudy: string;
  yearOfStudy: string;
  universityGpa: string;
  expectedGraduation: string;
  holidayStart: string;
  holidayEnd: string;
  languages: CvLanguageItem[];
  computerSkills: string;
  personality: string;
  hobbies: string;
  whyHireMe: string;
  generatedDate: string;
}
