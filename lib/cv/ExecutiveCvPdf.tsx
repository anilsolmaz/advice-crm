// lib/cv/ExecutiveCvPdf.tsx
import React from "react";
import {
  Document,
  Page,
  View,
  Text,
  Image,
  StyleSheet,
} from "@react-pdf/renderer";
import type { ExecutiveCvData } from "@/lib/cv/types";
import { toEnglishAscii } from "@/lib/utils/text";

export interface CvPhotoAsset {
  data: Buffer;
  format: "jpg" | "png";
}

const s = StyleSheet.create({
  page: {
    flexDirection: "column",
    backgroundColor: "#ffffff",
    fontFamily: "Helvetica",
    fontSize: 9,
    color: "#1e293b",
  },
  header: {
    backgroundColor: "#0f172a",
    paddingHorizontal: 24,
    paddingVertical: 18,
    borderBottomWidth: 3,
    borderBottomColor: "#1e3a8a",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
  },
  headerLeft: {
    flex: 1,
    paddingRight: 10,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  seasonBadge: {
    backgroundColor: "#1e3a8a",
    color: "#7dd3fc",
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 3,
    letterSpacing: 0.8,
  },
  brandBadge: {
    backgroundColor: "#1e293b",
    color: "#cbd5e1",
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 3,
    letterSpacing: 0.5,
  },
  fullName: {
    color: "#ffffff",
    fontSize: 19,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.4,
    marginBottom: 3,
  },
  targetRole: {
    color: "#7dd3fc",
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 0.4,
    marginBottom: 7,
  },
  contactRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 2,
  },
  contactItem: {
    color: "#cbd5e1",
    fontSize: 8,
  },
  photoBox: {
    width: 74,
    height: 92,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#ffffff",
    backgroundColor: "#1e3a8a",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  photoImg: {
    width: 70,
    height: 88,
    objectFit: "cover",
  },
  initialsText: {
    color: "#e0f2fe",
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    letterSpacing: 1,
  },
  photoSubText: {
    color: "#7dd3fc",
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    marginTop: 2,
    letterSpacing: 1,
  },
  body: {
    flexDirection: "row",
    flexGrow: 1,
  },
  sidebar: {
    width: "34%",
    backgroundColor: "#f8fafc",
    borderRightWidth: 1,
    borderRightColor: "#e2e8f0",
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 12,
  },
  main: {
    width: "66%",
    backgroundColor: "#ffffff",
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 13,
  },
  sideSectionTitle: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    letterSpacing: 0.7,
    borderBottomWidth: 1,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 3,
    marginBottom: 6,
  },
  sideItem: {
    marginBottom: 5,
  },
  sideLabel: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: "#64748b",
    textTransform: "uppercase",
    marginBottom: 1,
  },
  sideValue: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#1e293b",
    lineHeight: 1.3,
  },
  factWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  factPositive: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    color: "#065f46",
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 4,
  },
  factNeutral: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    color: "#475569",
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 4,
  },
  langBlock: {
    marginBottom: 6,
  },
  langHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  langName: {
    fontSize: 8.2,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  langLevel: {
    fontSize: 7.2,
    fontFamily: "Helvetica-Bold",
    color: "#1e3a8a",
  },
  barTrack: {
    height: 4,
    backgroundColor: "#e2e8f0",
    borderRadius: 2,
    overflow: "hidden",
  },
  barFill: {
    height: 4,
    backgroundColor: "#1e3a8a",
    borderRadius: 2,
  },
  mainSectionTitle: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
    letterSpacing: 0.9,
    borderBottomWidth: 1.5,
    borderBottomColor: "#cbd5e1",
    paddingBottom: 3,
    marginBottom: 7,
  },
  paragraph: {
    fontSize: 8.8,
    color: "#334155",
    lineHeight: 1.45,
  },
  whyHireBox: {
    marginTop: 5,
    backgroundColor: "#f8fafc",
    borderLeftWidth: 3,
    borderLeftColor: "#1e3a8a",
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 8.8,
    fontFamily: "Helvetica-Bold",
    color: "#1e293b",
    lineHeight: 1.4,
  },
  expCard: {
    borderLeftWidth: 2,
    borderLeftColor: "#93c5fd",
    paddingLeft: 10,
    marginBottom: 9,
  },
  expTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 2,
  },
  expTitle: {
    fontSize: 9.5,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  expDate: {
    fontSize: 7.5,
    fontFamily: "Helvetica-Bold",
    color: "#475569",
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
  },
  expCompany: {
    fontSize: 8.3,
    fontFamily: "Helvetica-Bold",
    color: "#1e3a8a",
    marginBottom: 3,
  },
  eduCard: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 6,
    padding: 10,
  },
  eduTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  eduUni: {
    fontSize: 9.8,
    fontFamily: "Helvetica-Bold",
    color: "#0f172a",
  },
  eduMajor: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    color: "#1e3a8a",
    marginTop: 2,
  },
  gpaBadge: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    color: "#065f46",
    fontSize: 7.8,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
  },
  eduMetaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 6,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    fontSize: 8,
    color: "#475569",
  },
  hobbyWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
  },
  hobbyPill: {
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#334155",
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    backgroundColor: "#f8fafc",
    paddingHorizontal: 24,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.5,
    color: "#64748b",
  },
});

function clean(v?: string | null): string {
  return toEnglishAscii(v || "").trim();
}

function getLangWidth(level: string): string {
  const l = (level || "").toUpperCase();
  if (l.includes("NATIVE") || l.includes("MOTHER")) return "100%";
  if (l.includes("ADVANCED") || l.includes("FLUENT") || l.includes("C1") || l.includes("C2")) return "90%";
  if (l.includes("UPPER")) return "75%";
  if (l.includes("INTERMEDIATE") || l.includes("B1") || l.includes("B2")) return "60%";
  if (l.includes("PRE")) return "45%";
  if (l.includes("ELEMENTARY") || l.includes("BASIC") || l.includes("A1") || l.includes("A2")) return "30%";
  return "60%";
}

function getInitials(name: string): string {
  const parts = clean(name).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
}

export function ExecutiveCvPdf({
  data,
  photo,
}: {
  data: ExecutiveCvData;
  photo: CvPhotoAsset | null;
}) {
  const fullName = clean(data.fullName) || "STUDENT APPLICANT";
  const desiredPosition = clean(data.desiredPosition);
  const locationLine = [clean(data.city), clean(data.country)]
    .filter(Boolean)
    .join(", ");
  const addressLine = [
    clean(data.addressLine1),
    clean(data.district),
    clean(data.city),
    clean(data.postalCode),
    clean(data.country),
  ]
    .filter(Boolean)
    .join(", ");

  const visibleLanguages = (data.languages || []).filter((l) => clean(l.language));
  const visibleExperiences = (data.workExperiences || []).filter(
    (e) => clean(e.companyName) || clean(e.jobTitle) || clean(e.duties),
  );
  const hobbyTags = clean(data.hobbies)
    .split(/[,;/|\n]+/)
    .map((t) => t.trim())
    .filter(Boolean);

  return (
    <Document
      title={`${fullName} - Work & Travel CV ${data.termYear}`}
      author="Advice International Education"
    >
      <Page size="A4" style={s.page}>
        {/* HEADER */}
        <View style={s.header}>
          <View style={s.headerLeft}>
            <View style={s.badgeRow}>
              <Text style={s.seasonBadge}>
                WORK &amp; TRAVEL USA · {data.termYear} SEASON
              </Text>
              <Text style={s.brandBadge}>ADVICE INTERNATIONAL</Text>
            </View>

            <Text style={s.fullName}>{fullName}</Text>
            {desiredPosition ? (
              <Text style={s.targetRole}>TARGET ROLE: {desiredPosition}</Text>
            ) : null}

            <View style={s.contactRow}>
              {clean(data.phone) ? (
                <Text style={s.contactItem}>Tel: {clean(data.phone)}</Text>
              ) : null}
              <Text style={s.contactItem}>Email: {clean(data.email)}</Text>
              {clean(data.whatsappSkypeId) &&
              clean(data.whatsappSkypeId) !== clean(data.phone) ? (
                <Text style={s.contactItem}>
                  WhatsApp: {clean(data.whatsappSkypeId)}
                </Text>
              ) : null}
              {locationLine ? (
                <Text style={s.contactItem}>{locationLine}</Text>
              ) : null}
            </View>
          </View>

          <View style={s.photoBox}>
            {photo ? (
              <Image
                src={{ data: photo.data, format: photo.format }}
                style={s.photoImg}
              />
            ) : (
              <View style={{ alignItems: "center" }}>
                <Text style={s.initialsText}>{getInitials(fullName)}</Text>
                <Text style={s.photoSubText}>PHOTO</Text>
              </View>
            )}
          </View>
        </View>

        {/* TWO-COLUMN BODY */}
        <View style={s.body}>
          {/* LEFT SIDEBAR */}
          <View style={s.sidebar}>
            {(clean(data.availableFrom) ||
              clean(data.availableUntil) ||
              clean(data.lengthOfStay) ||
              clean(data.desiredLocation)) ? (
              <View>
                <Text style={s.sideSectionTitle}>PROGRAM &amp; AVAILABILITY</Text>
                {(clean(data.availableFrom) || clean(data.availableUntil)) ? (
                  <View style={s.sideItem}>
                    <Text style={s.sideLabel}>Available Dates</Text>
                    <Text style={s.sideValue}>
                      {clean(data.availableFrom) || "TBA"} - {clean(data.availableUntil) || "TBA"}
                    </Text>
                  </View>
                ) : null}
                {clean(data.lengthOfStay) ? (
                  <View style={s.sideItem}>
                    <Text style={s.sideLabel}>Length of Stay</Text>
                    <Text style={s.sideValue}>{clean(data.lengthOfStay)}</Text>
                  </View>
                ) : null}
                {clean(data.desiredLocation) ? (
                  <View style={s.sideItem}>
                    <Text style={s.sideLabel}>Preferred Location</Text>
                    <Text style={s.sideValue}>{clean(data.desiredLocation)}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            <View>
              <Text style={s.sideSectionTitle}>PERSONAL DETAILS</Text>
              {clean(data.dateOfBirth) ? (
                <View style={s.sideItem}>
                  <Text style={s.sideLabel}>Date of Birth</Text>
                  <Text style={s.sideValue}>{clean(data.dateOfBirth)}</Text>
                </View>
              ) : null}
              {clean(data.gender) ? (
                <View style={s.sideItem}>
                  <Text style={s.sideLabel}>Gender</Text>
                  <Text style={s.sideValue}>{clean(data.gender)}</Text>
                </View>
              ) : null}
              {clean(data.nationality) ? (
                <View style={s.sideItem}>
                  <Text style={s.sideLabel}>Nationality</Text>
                  <Text style={s.sideValue}>{clean(data.nationality)}</Text>
                </View>
              ) : null}
              {clean(data.placeOfBirth) ? (
                <View style={s.sideItem}>
                  <Text style={s.sideLabel}>Place of Birth</Text>
                  <Text style={s.sideValue}>{clean(data.placeOfBirth)}</Text>
                </View>
              ) : null}
              {addressLine ? (
                <View style={s.sideItem}>
                  <Text style={s.sideLabel}>Address</Text>
                  <Text style={s.sideValue}>{addressLine}</Text>
                </View>
              ) : null}
            </View>

            {(data.hasDriversLicense || data.canSwim || data.smokes) ? (
              <View>
                <Text style={s.sideSectionTitle}>QUICK FACTS</Text>
                <View style={s.factWrap}>
                  {data.hasDriversLicense ? (
                    <Text
                      style={
                        data.hasDriversLicense === "YES"
                          ? s.factPositive
                          : s.factNeutral
                      }
                    >
                      {data.hasDriversLicense === "YES" ? "+ " : "- "}Driver&apos;s License
                    </Text>
                  ) : null}
                  {data.canSwim ? (
                    <Text
                      style={data.canSwim === "YES" ? s.factPositive : s.factNeutral}
                    >
                      {data.canSwim === "YES" ? "+ " : "- "}Swimmer
                    </Text>
                  ) : null}
                  {data.smokes ? (
                    <Text
                      style={data.smokes === "NO" ? s.factPositive : s.factNeutral}
                    >
                      {data.smokes === "NO" ? "Non-Smoker" : "Smoker"}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            {visibleLanguages.length > 0 ? (
              <View>
                <Text style={s.sideSectionTitle}>LANGUAGES</Text>
                {visibleLanguages.map((lang, idx) => (
                  <View key={idx} style={s.langBlock}>
                    <View style={s.langHeader}>
                      <Text style={s.langName}>{clean(lang.language)}</Text>
                      <Text style={s.langLevel}>
                        {clean(lang.level) || "INTERMEDIATE"}
                      </Text>
                    </View>
                    <View style={s.barTrack}>
                      <View
                        style={[s.barFill, { width: getLangWidth(lang.level) }]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            {clean(data.computerSkills) ? (
              <View>
                <Text style={s.sideSectionTitle}>COMPUTER SKILLS</Text>
                <Text style={s.paragraph}>{clean(data.computerSkills)}</Text>
              </View>
            ) : null}
          </View>

          {/* RIGHT MAIN COLUMN */}
          <View style={s.main}>
            {(clean(data.personality) || clean(data.whyHireMe)) ? (
              <View>
                <Text style={s.mainSectionTitle}>ABOUT ME &amp; WHY HIRE ME</Text>
                {clean(data.personality) ? (
                  <Text style={s.paragraph}>{clean(data.personality)}</Text>
                ) : null}
                {clean(data.whyHireMe) ? (
                  <Text style={s.whyHireBox}>{clean(data.whyHireMe)}</Text>
                ) : null}
              </View>
            ) : null}

            <View>
              <Text style={s.mainSectionTitle}>WORK EXPERIENCE</Text>
              {visibleExperiences.length === 0 ? (
                <Text style={[s.paragraph, { color: "#64748b" }]}>
                  University student applicant — motivated to gain international hospitality and customer service experience.
                </Text>
              ) : (
                visibleExperiences.map((exp, idx) => (
                  <View key={idx} style={s.expCard}>
                    <View style={s.expTopRow}>
                      <Text style={s.expTitle}>
                        {clean(exp.jobTitle) || clean(exp.companyName)}
                      </Text>
                      {(clean(exp.startDate) || clean(exp.endDate)) ? (
                        <Text style={s.expDate}>
                          {clean(exp.startDate) || "-"} - {clean(exp.endDate) || "Present"}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={s.expCompany}>
                      {[clean(exp.companyName), clean(exp.cityCountry)]
                        .filter(Boolean)
                        .join(" · ")}
                      {clean(exp.supervisor)
                        ? ` · Supervisor: ${clean(exp.supervisor)}`
                        : ""}
                    </Text>
                    {clean(exp.duties) ? (
                      <Text style={s.paragraph}>{clean(exp.duties)}</Text>
                    ) : null}
                  </View>
                ))
              )}
            </View>

            <View>
              <Text style={s.mainSectionTitle}>EDUCATION</Text>
              <View style={s.eduCard}>
                <View style={s.eduTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.eduUni}>
                      {clean(data.universityName) || "University Student"}
                    </Text>
                    {(clean(data.fieldOfStudy) || clean(data.yearOfStudy)) ? (
                      <Text style={s.eduMajor}>
                        {[clean(data.fieldOfStudy), clean(data.yearOfStudy)]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    ) : null}
                  </View>
                  {clean(data.universityGpa) ? (
                    <Text style={s.gpaBadge}>GPA: {clean(data.universityGpa)}</Text>
                  ) : null}
                </View>

                {(clean(data.expectedGraduation) ||
                  clean(data.holidayStart) ||
                  clean(data.holidayEnd)) ? (
                  <View style={s.eduMetaRow}>
                    {clean(data.expectedGraduation) ? (
                      <Text>
                        Expected Graduation: {clean(data.expectedGraduation)}
                      </Text>
                    ) : null}
                    {(clean(data.holidayStart) || clean(data.holidayEnd)) ? (
                      <Text>
                        Academic Break: {clean(data.holidayStart) || "-"} -{" "}
                        {clean(data.holidayEnd) || "-"}
                      </Text>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>

            {hobbyTags.length > 0 ? (
              <View>
                <Text style={s.mainSectionTitle}>HOBBIES &amp; INTERESTS</Text>
                <View style={s.hobbyWrap}>
                  {hobbyTags.map((tag, idx) => (
                    <Text key={idx} style={s.hobbyPill}>
                      {tag}
                    </Text>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </View>

        {/* FOOTER */}
        <View style={s.footer}>
          <Text>
            Advice International Education · Work &amp; Travel USA {data.termYear}
          </Text>
          <Text>
            Ref: ADV-{data.studentId.slice(0, 8).toUpperCase()} · {clean(data.generatedDate)}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
