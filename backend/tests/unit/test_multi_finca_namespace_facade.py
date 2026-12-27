"""Pruebas de contrato y aislamiento multi-tenant de ``multi_finca_namespace``."""

from flask_jwt_extended import create_access_token

from app import db
from app.models import FarmType, Finca, Role, User, UserFinca
from app.models.user import ApprovalStatus
from app.namespaces.finanzas import multi_finca_namespace


def _auth_header(app, user: User, finca_id: int) -> dict[str, str]:
    with app.app_context():
        token = create_access_token(
            identity=str(user.id),
            additional_claims={
                "id": user.id,
                "identification": user.identification,
                "role": user.role.value,
                "finca_id": finca_id,
            },
        )
        return {"Authorization": f"Bearer {token}"}


def test_multi_finca_namespace_routes_and_exports_preserved():
    assert multi_finca_namespace.multi_finca_ns.name == "multi-finca"
    registered_routes = {
        tuple(resource.urls)
        for resource in multi_finca_namespace.multi_finca_ns.resources
    }
    expected_routes = {
        ("/my-fincas",),
        ("/current",),
        ("/switch",),
        ("/check-access/<int:finca_id>",),
        ("/create",),
        ("/invite-user",),
        ("/compare-kpis",),
    }
    assert expected_routes.issubset(registered_routes)

    for symbol in (
        "multi_finca_ns",
        "finca_summary_model",
        "switch_finca_model",
        "current_finca_model",
        "switch_response_model",
        "MyFincasResource",
        "CurrentFincaResource",
        "SwitchFincaResource",
        "CheckAccessResource",
        "CreateFincaResource",
        "InviteUserResource",
        "CompareKPIsResource",
    ):
        assert hasattr(multi_finca_namespace, symbol), f"Falta símbolo {symbol}"

    assert hasattr(multi_finca_namespace.CreateFincaResource, "create_finca_model")
    assert hasattr(multi_finca_namespace.CreateFincaResource, "create_finca_response")
    assert hasattr(multi_finca_namespace.InviteUserResource, "invite_model")


def test_multi_finca_facade_access_switch_and_isolation(app, db_session):
    with app.app_context():
        finca_a = Finca.create(name="MF Finca A", type=FarmType.Tradicional, is_active=True)
        finca_b = Finca.create(name="MF Finca B", type=FarmType.Educativa, is_active=True)
        user = User.create(
            identification=820001,
            fullname="Productor MultiFinca",
            email="mf_user@villaluz.test",
            phone="3008200001",
            password="Str0ngTestPass!1",
            role=Role.Propietario,
            finca_id=finca_a.id,
            approval_status=ApprovalStatus.Approved,
            status=True,
        )
        UserFinca.assign(
            user.id, finca_a.id, role="Propietario", is_active=True, is_primary=True
        )
        db.session.commit()
        user_id, finca_a_id, finca_b_id = user.id, finca_a.id, finca_b.id

    client = app.test_client()
    headers = _auth_header(app, user, finca_a_id)

    # Listado y actual
    r_list = client.get("/api/v1/multi-finca/my-fincas", headers=headers)
    assert r_list.status_code == 200
    assert r_list.get_json()["data"]["count"] == 1

    r_curr = client.get("/api/v1/multi-finca/current", headers=headers)
    assert r_curr.status_code == 200
    assert r_curr.get_json()["data"]["finca_id"] == finca_a_id

    # Aislamiento: sin acceso a finca B
    r_check_b = client.get(
        f"/api/v1/multi-finca/check-access/{finca_b_id}", headers=headers
    )
    assert r_check_b.status_code == 200
    assert r_check_b.get_json()["data"]["has_access"] is False

    r_switch_denied = client.post(
        "/api/v1/multi-finca/switch",
        json={"finca_id": finca_b_id},
        headers=headers,
    )
    assert r_switch_denied.status_code == 403

    # Crear nueva finca desde /create y validar cambio permitido
    r_create = client.post(
        "/api/v1/multi-finca/create",
        json={"name": "MF Finca C", "type": "Tradicional"},
        headers=headers,
    )
    assert r_create.status_code == 201
    finca_c_id = r_create.get_json()["data"]["finca_id"]

    r_switch_ok = client.post(
        "/api/v1/multi-finca/switch",
        json={"finca_id": finca_c_id},
        headers=headers,
    )
    assert r_switch_ok.status_code == 200
    assert r_switch_ok.get_json()["data"]["finca"]["finca_id"] == finca_c_id

    with app.app_context():
        active = UserFinca.get_active_finca(user_id)
        assert active and active["finca_id"] == finca_c_id
