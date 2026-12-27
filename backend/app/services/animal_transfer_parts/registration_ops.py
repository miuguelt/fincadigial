"""Caso de uso ``register_or_claim`` para alta local o solicitud de transferencia."""

from __future__ import annotations

from datetime import date
import logging
from typing import Any

from sqlalchemy.exc import IntegrityError

from app import db
from app.models.animals import Animals, AnimalStatus
from app.models.animal_transfers import (
    AnimalIdentity,
    AnimalIdentityStatus,
    AnimalTransfer,
    AnimalTransferClaim,
    TransferClaimStatus,
    TransferStatus,
    build_identity_fingerprint,
    hash_transfer_code,
    normalize_identity_value,
)
from app.services.animal_transfer_parts.common import (
    AnimalTransferError,
    as_date,
    as_int,
    claim_matches_animal,
    ensure_identity,
    get_membership,
    sex_value,
)
from app.services.animal_transfer_parts.notifications import notify_claim

logger = logging.getLogger("app.services.animal_transfer_service")


def _validate_registration_payload(data: dict[str, Any]):
    record = str(data.get("record") or "").strip()
    birth_date = as_date(data.get("birth_date"), "birth_date")
    if birth_date > date.today():
        raise AnimalTransferError(
            "La fecha de nacimiento no puede ser futura", 422, "INVALID_BIRTH_DATE"
        )
    breeds_id = as_int(data.get("breeds_id"))
    if not record:
        raise AnimalTransferError(
            "El registro interno es obligatorio", 422, "RECORD_REQUIRED"
        )
    if not breeds_id or breeds_id <= 0:
        raise AnimalTransferError("La raza es obligatoria", 422, "BREED_REQUIRED")
    if data.get("weight") is None:
        raise AnimalTransferError("El peso es obligatorio", 422, "WEIGHT_REQUIRED")
    try:
        weight = float(data.get("weight"))
    except (TypeError, ValueError):
        raise AnimalTransferError(
            "El peso debe ser numérico", 422, "INVALID_WEIGHT"
        ) from None
    if weight <= 0 or weight > 2000:
        raise AnimalTransferError(
            "El peso debe estar entre 0 y 2000 kg", 422, "INVALID_WEIGHT"
        )
    return record, birth_date, breeds_id, weight, sex_value(data.get("sex"))


def _find_open_candidates(
    *, claim_code, fingerprint, birth_date, sex, breeds_id, data
) -> list[AnimalTransfer]:
    candidates: list[AnimalTransfer] = []
    if claim_code:
        candidates = (
            AnimalTransfer.query.filter_by(
                claim_code_hash=hash_transfer_code(claim_code),
                status=TransferStatus.OPEN,
            )
            .with_for_update()
            .all()
        )
        if candidates:
            transfer_animal = candidates[0].animal
            if not transfer_animal or not claim_matches_animal(
                transfer_animal,
                birth_date=birth_date,
                sex=sex,
                breeds_id=breeds_id,
                nfc_uid=data.get("nfc_uid"),
                lf_tag_code=data.get("lf_tag_code"),
            ):
                raise AnimalTransferError(
                    "Los datos del animal no coinciden con el código de transferencia",
                    422,
                    "IDENTITY_MISMATCH",
                )
    if not candidates:
        candidates = (
            AnimalTransfer.query.filter_by(
                fingerprint_hash=fingerprint, status=TransferStatus.OPEN
            )
            .with_for_update()
            .all()
        )
    return [candidate for candidate in candidates if candidate.is_open()]


def register_or_claim(
    *, user_id: int, finca_id: int, data: dict[str, Any]
) -> dict[str, Any]:
    """Registra un animal nuevo o crea una solicitud sobre una venta abierta."""
    get_membership(user_id, finca_id)
    record, birth_date, breeds_id, weight, sex = _validate_registration_payload(data)

    fingerprint = build_identity_fingerprint(
        record=record,
        birth_date=birth_date,
        sex=sex,
        breeds_id=breeds_id,
        nfc_uid=data.get("nfc_uid"),
        lf_tag_code=data.get("lf_tag_code"),
    )
    claim_code = str(data.get("claim_code") or "").strip()
    candidates = _find_open_candidates(
        claim_code=claim_code,
        fingerprint=fingerprint,
        birth_date=birth_date,
        sex=sex,
        breeds_id=breeds_id,
        data=data,
    )
    if len(candidates) > 1:
        raise AnimalTransferError(
            "Los datos coinciden con más de una venta; use el código privado de transferencia",
            409,
            "AMBIGUOUS_IDENTITY",
        )

    if candidates:
        transfer = candidates[0]
        if transfer.origin_finca_id == finca_id:
            raise AnimalTransferError(
                "El animal ya pertenece a esta finca", 409, "SAME_FARM"
            )
        pending = AnimalTransferClaim.query.filter_by(
            transfer_id=transfer.id, status=TransferClaimStatus.PENDING
        ).first()
        if pending:
            if (
                pending.claimant_user_id == user_id
                and pending.destination_finca_id == finca_id
            ):
                return {
                    "registration_status": "TRANSFER_PENDING",
                    "claim": pending.to_notification_dict(),
                }
            raise AnimalTransferError(
                "Esta venta ya tiene una solicitud pendiente",
                409,
                "CLAIM_ALREADY_PENDING",
            )

        claim = AnimalTransferClaim(
            transfer_id=transfer.id,
            claimant_user_id=user_id,
            destination_finca_id=finca_id,
            submitted_record=record,
            submitted_birth_date=birth_date,
            submitted_sex=sex.value,
            submitted_breeds_id=breeds_id,
            fingerprint_hash=fingerprint,
            requested_history=bool(data.get("request_history", True)),
            submitted_data={
                "record": record,
                "birth_date": birth_date.isoformat(),
                "sex": sex.value,
                "breeds_id": breeds_id,
                "weight": weight,
                "nfc_uid": data.get("nfc_uid"),
                "lf_tag_code": data.get("lf_tag_code"),
                "idFather": as_int(data.get("idFather")),
                "idMother": as_int(data.get("idMother")),
            },
        )
        db.session.add(claim)
        db.session.commit()
        notify_claim(transfer, claim)
        return {
            "registration_status": "TRANSFER_PENDING",
            "claim": claim.to_notification_dict(),
            "message": "Solicitud enviada al propietario original. El animal se creará al ser aprobada.",
        }

    if Animals.query.filter_by(record=record, finca_id=finca_id).first():
        raise AnimalTransferError(
            "Ya existe un animal con ese registro en esta finca", 409, "RECORD_CONFLICT"
        )

    animal = Animals(
        record=record,
        sex=sex,
        birth_date=birth_date,
        weight=weight,
        status=AnimalStatus.Vivo,
        finca_id=finca_id,
        breeds_id=breeds_id,
        idFather=as_int(data.get("idFather")),
        idMother=as_int(data.get("idMother")),
        entry_date=as_date(data.get("entry_date"), "entry_date")
        if data.get("entry_date")
        else date.today(),
        purchase_date=as_date(data.get("purchase_date"), "purchase_date")
        if data.get("purchase_date")
        else None,
    )
    animal.qr_code = Animals.generate_qr_code()
    db.session.add(animal)
    db.session.flush()
    identity_status = (
        AnimalIdentityStatus.UNVERIFIED
        if data.get("official_code")
        else AnimalIdentityStatus.PROVISIONAL
    )
    identity = ensure_identity(animal, origin_type="PURCHASED", status=identity_status)
    if data.get("official_code"):
        normalized_code = normalize_identity_value(data["official_code"]).upper()
        if AnimalIdentity.query.filter_by(official_code=normalized_code).first():
            db.session.rollback()
            raise AnimalTransferError(
                "El código oficial ya está asociado a otro animal",
                409,
                "OFFICIAL_CODE_CONFLICT",
            )
        from app.models.sinigan_registrations import SiniganRegistrations

        if SiniganRegistrations.query.filter_by(arete_sinigan=normalized_code).first():
            db.session.rollback()
            raise AnimalTransferError(
                "El código oficial ya está asociado a otro animal",
                409,
                "OFFICIAL_CODE_CONFLICT",
            )
        identity.official_code = normalized_code
        identity.official_system = "PENDING_ICA_VERIFICATION"
    try:
        db.session.commit()
    except IntegrityError as error:
        db.session.rollback()
        message = str(getattr(error, "orig", error)).lower()
        if "official_code" in message or "animal_identities.official_code" in message:
            raise AnimalTransferError(
                "El código oficial ya está asociado a otro animal",
                409,
                "OFFICIAL_CODE_CONFLICT",
            ) from error
        if "record" in message:
            raise AnimalTransferError(
                "Ya existe un animal con ese registro en esta finca",
                409,
                "RECORD_CONFLICT",
            ) from error
        raise
    try:
        from app.models.livestock_summary import LivestockSummary

        LivestockSummary.get_for_finca(finca_id).recalculate()
        db.session.commit()
    except Exception:
        logger.exception(
            "No se pudo actualizar el resumen ganadero tras registrar animal"
        )

    return {
        "registration_status": "CREATED_LOCAL",
        "animal": animal.to_namespace_dict(include_relations=False),
        "identity": identity.to_dict(),
    }
