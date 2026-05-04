"""Seed companies + jobs into postgres-jobs.

Run with: uv run python -m scripts.seed_jobs
Idempotent on (company.slug); jobs are added only if no jobs exist for that company.
"""
from __future__ import annotations

import asyncio
import textwrap
from typing import TypedDict

from sqlalchemy import delete, select

from services.jobs.app.db import SessionLocal
from services.jobs.app.models import Company, Job


class CompanyData(TypedDict):
    slug: str
    name: str
    logo_url: str
    website: str
    size: str
    industry: str
    description_md: str


class JobData(TypedDict):
    company_slug: str
    title: str
    location: str
    work_mode: str
    employment_type: str
    level: str
    salary_min: int | None
    salary_max: int | None
    currency: str
    tags: list[str]
    description_md: str
    requirements_md: str
    benefits_md: str


COMPANIES: list[CompanyData] = [
    {
        "slug": "acme",
        "name": "Acme",
        "logo_url": "",
        "website": "https://acme.example",
        "size": "51-200",
        "industry": "Developer tools",
        "description_md": "We build the dev-tooling backbone modern teams stand on. Series B, profitable, remote-first.",
    },
    {
        "slug": "globex",
        "name": "Globex",
        "logo_url": "",
        "website": "https://globex.example",
        "size": "201-500",
        "industry": "Fintech",
        "description_md": "Globex is rebuilding the consumer banking experience for Europe.",
    },
    {
        "slug": "hooli",
        "name": "Hooli",
        "logo_url": "",
        "website": "https://hooli.example",
        "size": "1000+",
        "industry": "Search & ads",
        "description_md": "Hooli helps the world find what matters. Big company energy with small-team autonomy.",
    },
    {
        "slug": "initech",
        "name": "Initech",
        "logo_url": "",
        "website": "https://initech.example",
        "size": "11-50",
        "industry": "Data infrastructure",
        "description_md": "Initech powers the analytics warehouse for some of the most loved B2B SaaS products.",
    },
    {
        "slug": "pied-piper",
        "name": "Pied Piper",
        "logo_url": "",
        "website": "https://piedpiper.example",
        "size": "51-200",
        "industry": "Compression / Distributed systems",
        "description_md": "Engineering-led startup compressing the entire internet. Yes, really.",
    },
    {
        "slug": "soylent",
        "name": "Soylent Labs",
        "logo_url": "",
        "website": "https://soylent.example",
        "size": "11-50",
        "industry": "Health & longevity",
        "description_md": "Personalised nutrition powered by ML. Backed by tier-1 healthtech investors.",
    },
]


JOBS: list[JobData] = [
    {
        "company_slug": "acme",
        "title": "Senior Backend Engineer",
        "location": "Remote (US/EU)",
        "work_mode": "remote",
        "employment_type": "full_time",
        "level": "senior",
        "salary_min": 140_000,
        "salary_max": 180_000,
        "currency": "USD",
        "tags": ["python", "fastapi", "postgres", "kafka"],
        "description_md": textwrap.dedent(
            """
            We're looking for a senior backend engineer to lead the design of our event pipeline.
            You'll work on a modern Python stack (FastAPI + Postgres + Kafka) and own large parts of the platform.
            """
        ).strip(),
        "requirements_md": textwrap.dedent(
            """
            - 5+ years building production APIs
            - Comfort with async Python and SQL
            - Experience operating Kafka in production
            """
        ).strip(),
        "benefits_md": "- Remote-first, async by default\n- $2k learning budget per year\n- Equity",
    },
    {
        "company_slug": "acme",
        "title": "Platform Engineer",
        "location": "Remote (US)",
        "work_mode": "remote",
        "employment_type": "full_time",
        "level": "mid",
        "salary_min": 110_000,
        "salary_max": 140_000,
        "currency": "USD",
        "tags": ["kubernetes", "terraform", "aws", "go"],
        "description_md": "Operate and evolve the platform powering all internal services. EKS, Terraform, Crossplane.",
        "requirements_md": "- 3+ years platform/SRE experience\n- Comfortable in Go or Python",
        "benefits_md": "- Remote-first\n- 4-day workweek pilot",
    },
    {
        "company_slug": "globex",
        "title": "Frontend Engineer",
        "location": "Berlin (Hybrid)",
        "work_mode": "hybrid",
        "employment_type": "full_time",
        "level": "mid",
        "salary_min": 70_000,
        "salary_max": 95_000,
        "currency": "EUR",
        "tags": ["react", "typescript", "nextjs"],
        "description_md": "Build the next generation of our consumer banking app with a small product-engineering pod.",
        "requirements_md": "- 3+ years React/TypeScript\n- Cares about UX",
        "benefits_md": "- 28 days PTO\n- Lunch on us",
    },
    {
        "company_slug": "globex",
        "title": "Senior iOS Engineer",
        "location": "Berlin (Hybrid)",
        "work_mode": "hybrid",
        "employment_type": "full_time",
        "level": "senior",
        "salary_min": 90_000,
        "salary_max": 115_000,
        "currency": "EUR",
        "tags": ["swift", "ios", "swiftui"],
        "description_md": "Lead the iOS app architecture; mentor a team of 4 engineers.",
        "requirements_md": "- 6+ years shipping iOS apps\n- SwiftUI + Combine experience",
        "benefits_md": "- 28 days PTO\n- Equity",
    },
    {
        "company_slug": "hooli",
        "title": "Staff ML Engineer",
        "location": "San Francisco",
        "work_mode": "on_site",
        "employment_type": "full_time",
        "level": "staff",
        "salary_min": 240_000,
        "salary_max": 320_000,
        "currency": "USD",
        "tags": ["pytorch", "aws", "python", "ml"],
        "description_md": "Lead model architecture for our flagship search ranking system at planetary scale.",
        "requirements_md": "- 8+ years in production ML\n- Deep PyTorch knowledge",
        "benefits_md": "- World-class compensation\n- On-site gourmet meals",
    },
    {
        "company_slug": "hooli",
        "title": "Junior Frontend Engineer",
        "location": "San Francisco",
        "work_mode": "on_site",
        "employment_type": "full_time",
        "level": "junior",
        "salary_min": 130_000,
        "salary_max": 160_000,
        "currency": "USD",
        "tags": ["react", "typescript"],
        "description_md": "Join our internal tools team and ship features that 1000s of engineers use daily.",
        "requirements_md": "- CS degree or equivalent experience\n- Strong fundamentals",
        "benefits_md": "- Mentorship program\n- 25 days PTO",
    },
    {
        "company_slug": "initech",
        "title": "Data Engineer",
        "location": "Remote (Worldwide)",
        "work_mode": "remote",
        "employment_type": "full_time",
        "level": "mid",
        "salary_min": 110_000,
        "salary_max": 140_000,
        "currency": "USD",
        "tags": ["dbt", "snowflake", "airflow", "python"],
        "description_md": "Build out the analytics warehouse and drive data quality across all internal pipelines.",
        "requirements_md": "- dbt + Snowflake (or BigQuery) production experience\n- Airflow",
        "benefits_md": "- Fully remote\n- Home-office stipend",
    },
    {
        "company_slug": "initech",
        "title": "Analytics Engineer Intern",
        "location": "Remote",
        "work_mode": "remote",
        "employment_type": "intern",
        "level": "junior",
        "salary_min": 50_000,
        "salary_max": 60_000,
        "currency": "USD",
        "tags": ["sql", "dbt"],
        "description_md": "12-week internship; pair with senior engineers building dbt models for our largest customers.",
        "requirements_md": "- Comfortable with SQL\n- Currently in a CS / analytics program",
        "benefits_md": "- Paid internship\n- Convertible to full-time",
    },
    {
        "company_slug": "pied-piper",
        "title": "Senior Distributed Systems Engineer",
        "location": "London",
        "work_mode": "hybrid",
        "employment_type": "full_time",
        "level": "senior",
        "salary_min": 90_000,
        "salary_max": 130_000,
        "currency": "GBP",
        "tags": ["go", "kubernetes", "rust", "distributed-systems"],
        "description_md": "Push the limits of compression and distributed coordination. Greenfield.",
        "requirements_md": "- 5+ years distributed systems\n- Go or Rust",
        "benefits_md": "- Equity in a fast-growing startup\n- Sabbatical after 4 years",
    },
    {
        "company_slug": "pied-piper",
        "title": "Engineering Manager",
        "location": "London",
        "work_mode": "hybrid",
        "employment_type": "full_time",
        "level": "principal",
        "salary_min": 130_000,
        "salary_max": 160_000,
        "currency": "GBP",
        "tags": ["leadership", "go", "distributed-systems"],
        "description_md": "Manage and grow a team of 6 building the core compression engine.",
        "requirements_md": "- 3+ years management\n- Strong technical background",
        "benefits_md": "- Equity\n- Health insurance",
    },
    {
        "company_slug": "soylent",
        "title": "Senior Backend Engineer",
        "location": "Lisbon (Hybrid)",
        "work_mode": "hybrid",
        "employment_type": "full_time",
        "level": "senior",
        "salary_min": 65_000,
        "salary_max": 85_000,
        "currency": "EUR",
        "tags": ["node", "typescript", "postgres"],
        "description_md": "Own the recommendation API powering personalised meal plans for hundreds of thousands of users.",
        "requirements_md": "- 5+ years Node/TypeScript\n- Postgres at scale",
        "benefits_md": "- Free Soylent\n- Hybrid 2 days/week",
    },
    {
        "company_slug": "soylent",
        "title": "Founding ML Engineer",
        "location": "Lisbon (Hybrid)",
        "work_mode": "hybrid",
        "employment_type": "full_time",
        "level": "senior",
        "salary_min": 75_000,
        "salary_max": 100_000,
        "currency": "EUR",
        "tags": ["python", "pytorch", "mlops"],
        "description_md": "Design the personalisation models that match each user with the right plan.",
        "requirements_md": "- ML in production\n- Comfort owning end-to-end",
        "benefits_md": "- Founding-team equity\n- Lots of pizza",
    },
]


async def main() -> None:
    async with SessionLocal() as session:
        # Wipe existing seed data — destructive only on dev DB.
        await session.execute(delete(Job))
        await session.execute(delete(Company).where(Company.slug != "placeholder"))
        await session.commit()

        slug_to_id: dict[str, str] = {}
        for c in COMPANIES:
            company = Company(**c)
            session.add(company)
            await session.flush()
            slug_to_id[c["slug"]] = company.id  # type: ignore[assignment]
        await session.commit()

        for j in JOBS:
            slug = j.pop("company_slug")  # type: ignore[misc]
            session.add(Job(**j, company_id=slug_to_id[slug]))
        await session.commit()
        print(f"Seeded {len(COMPANIES)} companies + {len(JOBS)} jobs.")


if __name__ == "__main__":
    asyncio.run(main())
