"""Pruebas de contrato, RBAC y aislamiento multi-finca de ``membership_namespace``."""

from flask_jwt_extended import create_access_token

from app import db
from app.models import FarmType, Finca, Role, User
from app.models.join_request import JoinRequest, JoinRequestStatus, JoinRequestType
from app.models.user import ApprovalStatus
from app.models.user_finca import UserFinca
from app.namespaces.users import membership_namespace


def _auth_header(app, user: User) -> dict[str, str]:
    with app.app_context():
        token = create_access_token(
            identity=str(user.id),
            additional_claims={
                "id": user.id,
                "identification": user.identification,
                "role": user.role.value,
                "finca_id": user.finca_id,
            },
        )
        return {"Authorization": f"Bearer {token}"}


def _seed_membership_world(app):
    with app.app_context():
        finca_a = Finca.create(name="Finca Membresía A", type=FarmType.Tradicional, is_active=True)
        finca_b = Finca.create(name="Finca Membresía B", type=FarmType.Educativa, is_active=True)

        admin_a = User.create(
            identification=710001,
            fullname="Admin Finca A",
            email="admin_mem_a@villaluz.test",
            phone="3007100001",
            password="Str0ngTestPass!1",
            role=Role.Administrador,
            finca_id=finca_a.id,
            approval_status=ApprovalStatus.Approved,
            status=True,
        )
        admin_b = User.create(
            identification=710002,
            fullname="Admin Finca B",
            email="admin_mem_b@villaluz.test",
            phone="3007100002",
            password="Str0ngTestPass!1",
            role=Role.Administrador,
            finca_id=finca_b.id,
            approval_status=ApprovalStatus.Approved,
            status=True,
        )
        applicant = User.create(
            identification=710003,
            fullname="Solicitante Rural",
            email="applicant_mem@villaluz.test",
            phone="3007100003",
            password="Str0ngTestPass!1",
            role=Role.Operario,
            finca_id=finca_b.id,
            approval_status=ApprovalStatus.Approved,
            status=True,
        )
        UserFinca.assign(admin_a.id, finca_a.id, role="Administrador", is_active=True)
        UserFinca.assign(admin_b.id, finca_b.id, role="Administrador", is_active=True)
        db.session.commit()
        return {
            "finca_a": finca_a,
            "finca_b": finca_b,
            "admin_a": admin_a,
            "admin_b": admin_b,
            "applicant": applicant,
        }


def test_membership_namespace_routes_and_exports_preserved():
    assert membership_namespace.membership_ns.name == "users/membership"
    assert membership_namespace.ADMIN_ROLES == ("Administrador", "Propietario")

    registered_routes = {
        tuple(resource.urls) for resource in membership_namespace.membership_ns.resources
    }
    expected_routes = {
        ("/requests",),
        ("/requests/pending",),
        ("/requests/<int:request_id>/respond",),
        ("/members",),
        ("/members/<int:member_id>/remove",),
        ("/search-users",),
        ("/switch",),
        ("/request",),
        ("/pending",),
        ("/pending/count",),
        ("/<int:request_id>/approve",),
        ("/<int:request_id>/reject",),
    }
    assert expected_routes.issubset(registered_routes)

    for symbol in (
        "ADMIN_ROLES",
        "membership_ns",
        "request_model",
        "respond_model",
        "JoinRequestCollection",
        "PendingRequests",
        "RespondRequest",
        "FincaMembers",
        "RemoveMember",
        "SearchUsers",
        "SwitchFinca",
        "MembershipRequestCreateDirect",
        "MembershipPendingDirect",
        "MembershipPendingCountDirect",
        "ApproveMembershipDirect",
        "RejectMembershipDirect",
    ):
        assert hasattr(membership_namespace, symbol), f"Falta símbolo {symbol}"


def test_membership_request_approve_and_rbac_isolation(app, db_session):
    world = _seed_membership_world(app)
    client = app.test_client()

    # Solicitante envía solicitud a finca A
    resp_create = client.post(
        "/api/v1/membership/request",
        json={"finca_id": world["finca_a"].id, "requested_role": "Operario", "message": "Apoyo ordeño"},
        headers=_auth_header(app, world["applicant"]),
    )
    assert resp_create.status_code == 201
    request_id = resp_create.get_json()["data"]["id"]

    # Admin de finca B NO ve ni puede aprobar solicitud de finca A
    resp_pending_b = client.get(
        "/api/v1/membership/pending/count",
        headers=_auth_header(app, world["admin_b"]),
    )
    assert resp_pending_b.status_code == 200
    assert resp_pending_b.get_json()["data"]["count"] == 0

    resp_approve_b = client.post(
        f"/api/v1/membership/{request_id}/approve",
        json={"role": "Operario"},
        headers=_auth_header(app, world["admin_b"]),
    )
    assert resp_approve_b.status_code == 403

    # Admin de finca A sí ve el conteo y aprueba
    resp_pending_a = client.get(
        "/api/v1/membership/pending/count",
        headers=_auth_header(app, world["admin_a"]),
    )
    assert resp_pending_a.status_code == 200
    assert resp_pending_a.get_json()["data"]["count"] == 1

    resp_approve_a = client.post(
        f"/api/v1/membership/{request_id}/approve",
        json={"role": "Operario"},
        headers=_auth_header(app, world["admin_a"]),
    )
    assert resp_approve_a.status_code == 200

    # Aprobar nuevamente es idempotente
    resp_repeat = client.post(
        f"/api/v1/membership/{request_id}/approve",
        json={"role": "Operario"},
        headers=_auth_header(app, world["admin_a"]),
    )
    assert resp_repeat.status_code == 200

    with app.app_context():
        assert UserFinca.has_access(world["applicant"].id, world["finca_a"].id) is True


def test_membership_invitation_reject_and_helpers_endpoints(app, db_session):
    world = _seed_membership_world(app)
    client = app.test_client()

    # Admin B no puede invitar a finca A
    resp_forbid = client.post(
        "/api/v1/membership/requests",
        json={"finca_id": world["finca_a"].id, "user_id": world["applicant"].id},
        headers=_auth_header(app, world["admin_b"]),
    )
    assert resp_forbid.status_code == 403

    # Búsqueda corta devuelve lista vacía
    resp_short = client.get(
        "/api/v1/membership/search-users?q=ab",
        headers=_auth_header(app, world["admin_a"]),
    )
    assert resp_short.status_code == 200
    assert resp_short.get_json()["data"] == []

    # Listado de miembros funciona para admin A
    resp_members = client.get(
        "/api/v1/membership/members",
        headers=_auth_header(app, world["admin_a"]),
    )
    assert resp_members.status_code == 200
    assert len(resp_members.get_json()["data"]) >= 1

    # Cambio de finca denegado sin membresía
    resp_switch_forbid = client.post(
        "/api/v1/membership/switch",
        json={"finca_id": world["finca_a"].id},
        headers=_auth_header(app, world["applicant"]),
    )
    assert resp_switch_forbid.status_code == 403

    # Rechazo de solicitud en finca A por admin A
    with app.app_context():
        req = JoinRequest(
            user_id=world["applicant"].id,
            finca_id=world["finca_a"].id,
            request_type=JoinRequestType.REQUEST,
            requested_role="Operario",
            status=JoinRequestStatus.PENDING,
        )
        db.session.add(req)
        db.session.commit()
        req_id = req.id

    resp_reject = client.post(
        f"/api/v1/membership/{req_id}/reject",
        headers=_auth_header(app, world["admin_a"]),
    )
    assert resp_reject.status_code == 200
    with app.app_context():
        assert db.session.get(JoinRequest, req_id).status == JoinRequestStatus.REJECTED
