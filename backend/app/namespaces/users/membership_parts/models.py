"""Modelos Swagger (flask-restx) del namespace de membresía multi-finca."""

from flask_restx import fields


def register_membership_models(membership_ns) -> dict:
    """Registra y retorna los modelos Swagger en ``membership_ns``."""
    request_model = membership_ns.model(
        "MembershipRequestAction",
        {
            "finca_id": fields.Integer(required=True, description="ID de la finca"),
            "user_id": fields.Integer(
                required=False, description="ID del usuario (para invitaciones)"
            ),
            "requested_role": fields.String(description="Rol propuesto/solicitado"),
            "notes": fields.String(description="Notas adicionales o mensaje"),
        },
    )

    respond_model = membership_ns.model(
        "MembershipResponse",
        {"approve": fields.Boolean(required=True, description="Aprobar o rechazar")},
    )

    return {
        "request_model": request_model,
        "respond_model": respond_model,
    }
