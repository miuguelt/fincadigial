"""Proveedor inicial de intercambio manual asistido (sin API oficial ICA/SINIGAN)."""

from __future__ import annotations

from typing import Any

from app.services.official_registry.types import (
    InventorySnapshotResult,
    SubmissionResult,
    VerificationResult,
)


class ManualExchangeProvider:
    """Adaptador sin red que canaliza operaciones hacia CSV/XLSX y conciliación.

    Mientras no exista un convenio formal con el ICA/MinAgricultura, este
    proveedor garantiza que ningún registro digitado manualmente se marque como
    VERIFIED y nunca realiza llamadas HTTP ni scraping.
    """

    provider_code: str = "manual_exchange"

    def supports_live_verification(self) -> bool:
        return False

    def verify_animal_identity(
        self, *, official_code: str, rspp_code: str
    ) -> VerificationResult:
        code = (official_code or "").strip().upper()
        rspp = (rspp_code or "").strip()
        return VerificationResult(
            provider_code=self.provider_code,
            official_code=code,
            rspp_code=rspp,
            verified=False,
            status="UNVERIFIED",
            verification_reference=(
                "Pendiente de verificación oficial ICA/SINIGAN (intercambio manual)"
            ),
            verified_at=None,
            message=(
                "El proveedor manual no verifica identidades en vivo. "
                "Exporte el inventario e importe la respuesta oficial de SINIGAN V6."
            ),
        )

    def fetch_farm_inventory(self, *, rspp_code: str) -> InventorySnapshotResult:
        rspp = (rspp_code or "").strip()
        return InventorySnapshotResult(
            provider_code=self.provider_code,
            rspp_code=rspp,
            available=False,
            rows=(),
            fetched_at=None,
            message=(
                "No existe conexión directa con SINIGAN V6. "
                "Cargue el censo descargado en CSV o XLSX en el módulo de conciliación."
            ),
        )

    def submit_movement_draft(
        self, *, movement_payload: dict[str, Any]
    ) -> SubmissionResult:
        return SubmissionResult(
            provider_code=self.provider_code,
            submitted=False,
            status="MANUAL_REQUIRED",
            external_reference=None,
            message=(
                "El borrador debe radicarse directamente en el portal oficial SINIGAN V6 "
                "y luego registrar el número de GSMI y Bono de Venta en VillaLuz."
            ),
            raw_payload={"animal_id": movement_payload.get("animal_id")},
        )
