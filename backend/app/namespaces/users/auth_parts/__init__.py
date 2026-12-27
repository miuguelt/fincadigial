"""Submódulos cohesivos para la fachada ``auth_namespace``."""

from app.namespaces.users.auth_parts.helpers import (
    build_user_claims,
    mask_email,
    normalize_identifier,
    resolve_access_expires_seconds,
    user_id_to_lookup,
)
from app.namespaces.users.auth_parts.models import register_auth_models
from app.namespaces.users.auth_parts.rate_limiting import apply_auth_rate_limits

__all__ = [
    "apply_auth_rate_limits",
    "build_user_claims",
    "mask_email",
    "normalize_identifier",
    "register_auth_models",
    "resolve_access_expires_seconds",
    "user_id_to_lookup",
]
