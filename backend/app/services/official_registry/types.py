"""Tipos de datos del puerto desacoplado para registros oficiales (ICA / SINIGAN)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Optional


@dataclass(frozen=True)
class VerificationResult:
    """Resultado de verificar un código oficial contra un proveedor de registro."""

    provider_code: str
    official_code: str
    rspp_code: str
    verified: bool
    status: str  # "UNVERIFIED" | "VERIFIED" | "REJECTED" | "UNAVAILABLE"
    verification_reference: Optional[str] = None
    verified_at: Optional[datetime] = None
    message: str = ""
    raw_payload: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class InventorySnapshotResult:
    """Instantánea de inventario obtenida desde un proveedor oficial."""

    provider_code: str
    rspp_code: str
    available: bool
    rows: tuple[dict[str, Any], ...] = ()
    fetched_at: Optional[datetime] = None
    message: str = ""


@dataclass(frozen=True)
class SubmissionResult:
    """Resultado de remitir un borrador de movilización (GSMI) a un proveedor."""

    provider_code: str
    submitted: bool
    status: str  # "MANUAL_REQUIRED" | "SUBMITTED" | "REJECTED" | "UNAVAILABLE"
    external_reference: Optional[str] = None
    message: str = ""
    raw_payload: dict[str, Any] = field(default_factory=dict)
