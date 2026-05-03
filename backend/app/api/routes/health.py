import base64
import json
from datetime import datetime, timedelta, timezone
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from PIL import Image, ImageStat
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.database import get_db
from app.models.health import CropScan
from app.models.user import User
from app.schemas.health import ClaudeHealthResult, CropScanHistoryResponse, CropScanResponse
from app.services.anthropic_client import get_anthropic_client


router = APIRouter(prefix="/health", tags=["crop health"])

SCAN_UPLOAD_DIR = settings.backend_dir / "uploads" / "scans"
ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_IMAGE_BYTES = 5 * 1024 * 1024
CLAUDE_MODEL = "claude-opus-4-5"


def require_farmer(user: User) -> None:
    if user.role != "farmer":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Farmer access required")


def check_daily_rate_limit(db: Session, user: User) -> None:
    since = datetime.now(timezone.utc) - timedelta(days=1)
    count = db.scalar(select(func.count(CropScan.id)).where(CropScan.farmer_id == user.id, CropScan.created_at >= since))
    if count >= 10:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="Daily scan limit reached")


def image_quality_is_low(image: Image.Image) -> bool:
    grayscale = image.convert("L").resize((96, 96))
    return ImageStat.Stat(grayscale).stddev[0] < 8


def prepare_image(image_bytes: bytes) -> tuple[bytes, str]:
    try:
        with Image.open(BytesIO(image_bytes)) as image:
            image.verify()
        with Image.open(BytesIO(image_bytes)) as image:
            image = image.convert("RGB")
            if image_quality_is_low(image):
                raise HTTPException(
                    status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                    detail={"error": "image_quality", "message": "Please upload a clearer photo of the affected area"},
                )
            image.thumbnail((1024, 1024))
            output = BytesIO()
            image.save(output, "JPEG", quality=90, optimize=True)
            return output.getvalue(), "image/jpeg"
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid image file") from exc


async def read_validated_image(file: UploadFile) -> tuple[bytes, str]:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Image must be jpg, png, or webp")
    image_bytes = await file.read()
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Image must be 5MB or smaller")
    return await run_in_threadpool(prepare_image, image_bytes)


def save_scan_image(image_bytes: bytes) -> str:
    SCAN_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"{uuid4()}.jpg"
    path = SCAN_UPLOAD_DIR / filename
    path.write_bytes(image_bytes)
    return filename


def extract_json(text: str) -> ClaudeHealthResult:
    try:
        start = text.index("{")
        end = text.rindex("}") + 1
        return ClaudeHealthResult.model_validate(json.loads(text[start:end]))
    except Exception as exc:
        raise ValueError("Claude returned invalid JSON") from exc


def call_claude(crop_name: str, image_bytes: bytes, media_type: str, strict: bool = False) -> ClaudeHealthResult:
    if settings.anthropic_api_key in {"", "your_key_here"}:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Anthropic API key is not configured")

    prompt = (
        "Analyze this crop image for disease. Return ONLY valid JSON matching this schema: "
        '{"is_healthy": bool, "disease_name": str, "confidence_pct": float, '
        '"severity": "mild|moderate|severe|none", "affected_part": "leaves|stem|roots|fruit|unknown", '
        '"organic_remedy": str, "chemical_remedy": str, "dosage_timeline": str}. '
        'If the image is blurry or unrecognisable, return {"error":"image_quality","message":"Please upload a clearer photo of the affected area"}. '
        f"Crop name: {crop_name}."
    )
    if strict:
        prompt += " Do not include markdown, prose, code fences, comments, or trailing commas."

    response = get_anthropic_client().messages.create(
        model=CLAUDE_MODEL,
        max_tokens=1200,
        system="You are an expert agricultural plant pathologist. Analyse the crop image and return ONLY valid JSON.",
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": media_type,
                            "data": base64.b64encode(image_bytes).decode("ascii"),
                        },
                    },
                    {"type": "text", "text": prompt},
                ],
            }
        ],
    )
    text = "".join(block.text for block in response.content if getattr(block, "type", None) == "text")
    try:
        payload = json.loads(text[text.index("{") : text.rindex("}") + 1])
        if payload.get("error") == "image_quality":
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=payload)
    except HTTPException:
        raise
    except Exception:
        pass
    return extract_json(text)


async def analyze_with_retry(crop_name: str, image_bytes: bytes, media_type: str) -> ClaudeHealthResult:
    try:
        return await run_in_threadpool(call_claude, crop_name, image_bytes, media_type, False)
    except ValueError:
        return await run_in_threadpool(call_claude, crop_name, image_bytes, media_type, True)


async def create_scan_record(
    request: Request,
    db: Session,
    current_user: User,
    crop_name: str,
    file: UploadFile,
) -> CropScan:
    require_farmer(current_user)
    check_daily_rate_limit(db, current_user)
    image_bytes, media_type = await read_validated_image(file)
    result = await analyze_with_retry(crop_name, image_bytes, media_type)
    filename = await run_in_threadpool(save_scan_image, image_bytes)
    image_url = str(request.base_url).rstrip("/") + f"/uploads/scans/{filename}"
    scan = CropScan(
        farmer_id=current_user.id,
        image_url=image_url,
        crop_name=crop_name,
        disease_name=result.disease_name,
        confidence_pct=result.confidence_pct,
        severity=result.severity,
        affected_part=result.affected_part,
        organic_remedy=result.organic_remedy,
        chemical_remedy=result.chemical_remedy,
        dosage_timeline=result.dosage_timeline,
        is_healthy=result.is_healthy,
    )
    db.add(scan)
    db.commit()
    db.refresh(scan)
    return scan


@router.post("/scan", response_model=CropScanResponse, status_code=status.HTTP_201_CREATED)
async def scan_crop(
    request: Request,
    crop_name: str = Form(...),
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CropScan:
    return await create_scan_record(request, db, current_user, crop_name, image)


@router.post("/scan/batch", response_model=list[CropScanResponse], status_code=status.HTTP_201_CREATED)
async def batch_scan_crop(
    request: Request,
    crop_name: str = Form(...),
    images: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[CropScan]:
    if len(images) > 5:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Batch scan supports up to 5 images")
    scans = []
    for image in images:
        scans.append(await create_scan_record(request, db, current_user, crop_name, image))
    return scans


@router.get("/scans", response_model=CropScanHistoryResponse)
def list_scans(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=10),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CropScanHistoryResponse:
    require_farmer(current_user)
    stmt = select(CropScan).where(CropScan.farmer_id == current_user.id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    scans = db.scalars(stmt.order_by(CropScan.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return CropScanHistoryResponse(items=scans, page=page, page_size=page_size, total=total)


@router.get("/scans/{scan_id}", response_model=CropScanResponse)
def get_scan(scan_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> CropScan:
    require_farmer(current_user)
    scan = db.get(CropScan, scan_id)
    if not scan or scan.farmer_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scan not found")
    return scan


def build_report(scan: CropScan) -> BytesIO:
    buffer = BytesIO()
    styles = getSampleStyleSheet()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=2 * cm, leftMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm)
    story = [
        Paragraph("AgriSense Crop Health Report", styles["Title"]),
        Paragraph(f"Scan date: {scan.created_at.strftime('%d %b %Y, %I:%M %p')}", styles["Normal"]),
        Paragraph(f"Crop name: {scan.crop_name}", styles["Normal"]),
        Spacer(1, 0.5 * cm),
        Paragraph("Diagnosis", styles["Heading2"]),
        Table(
            [["Disease", scan.disease_name], ["Severity", scan.severity.title()], ["Confidence", f"{scan.confidence_pct:.1f}%"]],
            colWidths=[4 * cm, 10 * cm],
        ),
        Spacer(1, 0.4 * cm),
        Paragraph("Affected Area", styles["Heading2"]),
        Paragraph(f"Affected part: {scan.affected_part}", styles["Normal"]),
        Spacer(1, 0.4 * cm),
        Paragraph("Treatment Plan", styles["Heading2"]),
        Table(
            [["Organic Remedy", "Chemical Remedy"], [Paragraph(scan.organic_remedy, styles["BodyText"]), Paragraph(scan.chemical_remedy, styles["BodyText"])]],
            colWidths=[7 * cm, 7 * cm],
            style=TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("GRID", (0, 0), (-1, -1), 0.5, colors.lightgrey)]),
        ),
        Spacer(1, 0.4 * cm),
        Paragraph("Dosage Timeline", styles["Heading2"]),
        Table([["Timeline"], [Paragraph(scan.dosage_timeline, styles["BodyText"])]], colWidths=[14 * cm]),
        Spacer(1, 1 * cm),
        Paragraph("Generated by AgriSense AI | For advisory use only", styles["Italic"]),
    ]
    doc.build(story)
    buffer.seek(0)
    return buffer


@router.get("/scans/{scan_id}/report")
async def scan_report(scan_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> StreamingResponse:
    scan = get_scan(scan_id, db, current_user)
    buffer = await run_in_threadpool(build_report, scan)
    return StreamingResponse(
        buffer,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="agrisense-scan-{scan.id}.pdf"'},
    )
