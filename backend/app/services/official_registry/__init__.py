"""Puerto desacoplado de interoperabilidad oficial ICA / SINIGAN V6."""

from app.services.official_registry.manual_provider import ManualExchangeProvider
from app.services.official_registry.ports import OfficialRegistryProvider
from app.services.official_registry.types import (
    InventorySnapshotResult,
    SubmissionResult,
    VerificationResult,
)

__all__ = [
    "OfficialRegistryProvider",
    "ManualExchangeProvider",
    "VerificationResult",
    "InventorySnapshotResult",
    "SubmissionResult",
]
