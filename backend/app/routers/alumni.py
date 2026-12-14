from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import Settings, get_settings
from app.database import get_db_session
from app.models import Alumni
from app.schemas import AlumniImportRequest, AlumniImportResponse, AlumniOut
from app.services.phone import build_deep_link, generate_deterministic_token, normalize_sg_phone

router = APIRouter(prefix="/api/alumni", tags=["alumni"])


def _to_alumni_out(
    row: Alumni,
    settings: Settings,
    include_raw_phone: bool = False,
) -> AlumniOut:
    display, url = build_deep_link(row.onboarding_token, settings.clean_bot_username)
    return AlumniOut(
        id=row.id,
        full_name=row.full_name,
        phone_masked=row.phone_masked,
        phone_normalized=row.phone_normalized if include_raw_phone else None,
        institution=row.institution,
        institution_detail=row.institution_detail,
        department=row.department,
        cohort_year=row.cohort_year,
        onboarding_token=row.onboarding_token,
        deep_link_display=display,
        deep_link_url=url,
        telegram_username=row.telegram_username,
        linked=row.telegram_chat_id is not None,
        status=row.status,
        opted_out=row.opted_out,
        updated_at=row.updated_at,
    )


@router.get("", response_model=list[AlumniOut])
async def list_alumni(
    include_raw_phone: bool = Query(default=False),
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> list[AlumniOut]:
    stmt = select(Alumni).order_by(Alumni.created_at.desc())
    rows = (await session.execute(stmt)).scalars().all()
    return [_to_alumni_out(row, settings, include_raw_phone=include_raw_phone) for row in rows]


@router.post("/import", response_model=AlumniImportResponse)
async def import_alumni(
    payload: AlumniImportRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings),
) -> AlumniImportResponse:
    imported = 0
    updated = 0
    skipped_invalid = 0

    for item in payload.records:
        try:
            normalized, masked = normalize_sg_phone(item.phone)
        except ValueError:
            skipped_invalid += 1
            continue

        stmt = select(Alumni).where(Alumni.phone_normalized == normalized)
        existing = (await session.execute(stmt)).scalar_one_or_none()

        token = (item.onboarding_token or "").strip() or generate_deterministic_token(
            normalized, settings.token_prefix
        )

        if existing:
            existing.full_name = item.full_name.strip()
            existing.phone_masked = masked
            existing.institution = item.institution.strip() or existing.institution
            existing.institution_detail = item.institution_detail
            existing.department = item.department.strip() or existing.department
            existing.cohort_year = item.cohort_year.strip() or existing.cohort_year
            updated += 1
        else:
            session.add(
                Alumni(
                    full_name=item.full_name.strip(),
                    phone_normalized=normalized,
                    phone_masked=masked,
                    institution=item.institution.strip() or "Other",
                    institution_detail=item.institution_detail,
                    department=item.department.strip() or "General",
                    cohort_year=item.cohort_year.strip() or "2025",
                    onboarding_token=token,
                    status="pending_outreach",
                )
            )
            imported += 1

    await session.commit()
    return AlumniImportResponse(
        imported=imported,
        updated=updated,
        skipped_invalid=skipped_invalid,
        message=f"Synced {imported} new and {updated} existing alumni records.",
    )
