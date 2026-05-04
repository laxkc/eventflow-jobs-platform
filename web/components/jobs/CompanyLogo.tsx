import { Building2 } from "lucide-react";
import type { Company } from "@/lib/api";

const PALETTE = [
  "bg-emerald-100 text-emerald-800",
  "bg-blue-100 text-blue-800",
  "bg-violet-100 text-violet-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-teal-100 text-teal-800",
];

function colorForSlug(slug: string) {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) | 0;
  return PALETTE[Math.abs(h) % PALETTE.length];
}

export function CompanyLogo({
  company,
  size = 40,
}: {
  company: Pick<Company, "slug" | "name" | "logo_url">;
  size?: number;
}) {
  if (company.logo_url) {
    return (
      <img
        src={company.logo_url}
        alt={company.name}
        className="rounded-lg object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const initials = company.name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div
      className={`rounded-lg flex items-center justify-center font-semibold ${colorForSlug(company.slug)}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      aria-hidden
    >
      {initials || <Building2 className="h-4 w-4" />}
    </div>
  );
}
