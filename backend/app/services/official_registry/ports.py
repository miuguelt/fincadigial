"""Puerto (Protocol) para proveedores de interoperabilidad oficial ICA / SINIGAN."""

from __future__ import annotations

from typing import Any, Protocol, runtime_checkable

from app.services.official_registry.types import (
    InventorySnapshotResult,
    SubmissionResult,
    VerificationResult,
)


@runtime_checkable
class OfficialRegistryProvider(Protocol):
    """Contrato común para intercambio manual o futura API oficial SINIGAN V6."""

    provider_code: str

    def supports_live_verification(self) -> bool:
        """Indica si el proveedor consulta en vivo una autoridad oficial."""
        ...

    def verify_animal_identity(
        self, *, official_code: str, rspp_code: str
    ) -> VerificationResult:
        """Consulta o informa el estado de verificación de un DIN/arete oficial."""
        ...

    def fetch_farm_inventory(self, *, rspp_code: str) -> InventorySnapshotResult:
        """Obtiene el censo oficial del predio o indica que requiere carga manual."""
        ...

    def submit_movement_draft(
        self, *, movement_payload: dict[str, Any]
    ) -> SubmissionResult:
        """Remite un borrador de movilización (GSMI) o solicita trámite asistido."""
        ...
