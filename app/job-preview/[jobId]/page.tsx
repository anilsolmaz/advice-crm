// app/job-preview/[jobId]/page.tsx
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import JobPreviewClient from "./JobPreviewClient";

export const dynamic = "force-dynamic";

export default async function PublicJobPreviewPage({
  params,
}: {
  params: { jobId: string };
}) {
  const job = await prisma.watJob.findUnique({
    where: { id: params.jobId },
  });

  if (!job || !job.isActive) {
    notFound();
  }

  return (
    <JobPreviewClient
      job={{
        id: job.id,
        sponsor: job.sponsor,
        program: job.program,
        jobCategory: job.jobCategory,
        jobTitle: job.jobTitle,
        placementType: job.placementType,
        location: job.location,
        state: job.state,
        arrivalAirport: job.arrivalAirport,
        hourlyWage: String(job.hourlyWage),
        avgWorkingHours: job.avgWorkingHours,
        accommodationCost: job.accommodationCost
          ? String(job.accommodationCost)
          : null,
        accommodationDeposit: job.accommodationDeposit
          ? String(job.accommodationDeposit)
          : null,
        food: job.food,
        transportation: job.transportation,
        workApparel: job.workApparel,
        position: job.position,
        genderPreference: job.genderPreference,
        jobStartDate: job.jobStartDate.toISOString(),
        jobEndDate: job.jobEndDate.toISOString(),
        earlyLeaveInfo: job.earlyLeaveInfo,
        numPlacements: job.numPlacements,
        filledPlacements: job.filledPlacements,
        bonus: job.bonus,
        additionalInfo: job.additionalInfo,
        imageUrls: job.imageUrls || [],
      }}
    />
  );
}
