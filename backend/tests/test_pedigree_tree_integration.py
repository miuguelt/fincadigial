"""Pruebas de integración del motor genealógico, caché multi-tenant e invalidación (Tier 2)."""

from datetime import date
import sqlalchemy as sa

from app import db
from app.models import FarmType, Finca
from app.models.animal_images import AnimalImages
from app.models.animals import AnimalStatus, Animals, Sex
from app.models.breeds import Breeds
from app.models.species import Species
from app.models.user import ApprovalStatus, Role
from app.utils.pedigree_cache import _cache_key
from app.utils.tree_builder import build_ancestor_tree, build_descendant_tree
from tests.conftest import _create_user, _make_jwt, get_test_password

BASE = "/api/v1"


def _seed_species_and_breed():
    sp = Species.query.first() or Species.create(name="Bovino Genealogía")
    br = Breeds.query.first() or Breeds.create(name="Brahman", species_id=sp.id)
    db.session.commit()
    return sp, br


def _make_animal(record, sex, breed_id, finca_id, **kwargs):
    return Animals.create(
        record=record,
        sex=sex,
        weight=400.0,
        birth_date=date(2022, 1, 15),
        breeds_id=breed_id,
        finca_id=finca_id,
        status=kwargs.pop("status", AnimalStatus.Vivo),
        **kwargs,
    )


class TestPedigreeTreeIntegration:
    def test_enriched_nodes_single_batch_images_and_grandparent_fallback(
        self, app, client, auth_headers
    ):
        with app.app_context():
            finca = Finca.query.first()
            _, breed = _seed_species_and_breed()
            gp = _make_animal("ABU-P-01", Sex.Macho, breed.id, finca.id)
            gm = _make_animal("ABU-M-01", Sex.Hembra, breed.id, finca.id)
            madre = _make_animal("MADRE-01", Sex.Hembra, breed.id, finca.id, idFather=gp.id)
            cria = _make_animal(
                "CRIA-01",
                Sex.Hembra,
                breed.id,
                finca.id,
                idFather=None,
                idMother=madre.id,
                idFatherFather=gp.id,
                idFatherMother=gm.id,
            )
            # Dos imágenes en madre: una secundaria y una principal
            img_sec = AnimalImages(
                animal_id=madre.id,
                finca_id=finca.id,
                filename="sec.jpg",
                filepath="animals/madre/sec.jpg",
                is_primary=False,
            )
            img_pri = AnimalImages(
                animal_id=madre.id,
                finca_id=finca.id,
                filename="pri.webp",
                filepath="animals/madre/pri.webp",
                thumbnail_path="animals/madre/thumb_pri.webp",
                is_primary=True,
            )
            db.session.add_all([img_sec, img_pri])
            db.session.commit()
            cria_id, madre_id, gp_id, gm_id = cria.id, madre.id, gp.id, gm.id

        # Medir consultas SQL durante generación para asegurar cero N+1
        query_count = 0

        def _count_sql(conn, cursor, statement, parameters, context, executemany):
            nonlocal query_count
            query_count += 1

        with app.app_context():
            sa.event.listen(db.engine, "before_cursor_execute", _count_sql)
            try:
                resp = client.get(
                    f"{BASE}/animals/tree/ancestors?animal_id={cria_id}&max_depth=3"
                    "&fields=id,record,sex,breed,status,primary_image_url,idFather,idMother",
                    headers=auth_headers,
                )
            finally:
                sa.event.remove(db.engine, "before_cursor_execute", _count_sql)

        assert resp.status_code == 200
        data = resp.get_json()["data"]
        assert data["rootId"] == cria_id
        assert data["depth"] == 2
        assert query_count <= 10

        nodes = data["nodes"]
        madre_node = nodes[str(madre_id)]
        assert madre_node["breed"] == {"id": breed.id, "name": "Brahman"}
        assert madre_node["status"] == "Vivo"
        assert "thumb_pri.webp" in (madre_node["primary_image_url"] or "")
        assert "idFatherFather" not in madre_node  # respetó filtro `fields`

        # Ranuras Ahnentafel: padre faltante (slot 2), abuelos paternos (4, 5), madre (3), abuelo materno (6)
        slots = data["pedigree_slots"]
        assert "2" not in slots
        assert slots["4"]["animal_id"] == gp_id
        assert slots["4"]["branch"] == "paternal"
        assert slots["4"]["repeated"] is True
        assert slots["5"]["animal_id"] == gm_id
        assert slots["3"]["animal_id"] == madre_id
        assert slots["6"]["animal_id"] == gp_id
        assert slots["6"]["branch"] == "maternal"
        assert slots["6"]["repeated"] is True

        metrics = data["metrics"]
        assert metrics["has_consanguinity"] is True
        assert gp_id in metrics["repeated_ancestor_ids"]
        assert metrics["inbreeding_coefficient"] == 0.125
        assert metrics["cycle_detected"] is False
        assert metrics["unique_count"] == 3
        assert metrics["total_slots_filled"] == 4
        assert metrics["total_slots_expected"] == 14

    def test_multi_tenant_cache_isolation_and_endpoint_access(self, app, client):
        with app.app_context():
            finca1 = Finca.create(name="Finca Uno", type=FarmType.Tradicional, is_active=True)
            finca2 = Finca.create(name="Finca Dos", type=FarmType.Educativa, is_active=True)
            db.session.commit()
            user1 = _create_user(
                1001, "Admin Uno", "u1@villaluz.com", "3001112233",
                get_test_password(), Role.Administrador, finca1.id, ApprovalStatus.Approved,
            )
            user2 = _create_user(
                1002, "Admin Dos", "u2@villaluz.com", "3004445566",
                get_test_password(), Role.Administrador, finca2.id, ApprovalStatus.Approved,
            )
            headers1 = _make_jwt(app, user1, finca1)
            headers2 = _make_jwt(app, user2, finca2)
            _, breed = _seed_species_and_breed()
            a1 = _make_animal("F1-001", Sex.Macho, breed.id, finca1.id)
            db.session.commit()
            a1_id, f1_id, f2_id = a1.id, finca1.id, finca2.id

            k1 = _cache_key("ancestors", a1_id, 5, None, finca_id=f1_id)
            k2 = _cache_key("ancestors", a1_id, 5, None, finca_id=f2_id)
            assert k1 != k2
            assert f"f{f1_id}" in k1
            assert f"f{f2_id}" in k2

        # Finca 1 ve su animal y llena su caché
        r1 = client.get(f"{BASE}/animals/tree/ancestors?animal_id={a1_id}", headers=headers1)
        assert r1.status_code == 200
        assert r1.get_json()["data"]["counts"]["nodes"] == 1

        # Finca 2 NO debe recibir el caché de Finca 1
        r2 = client.get(f"{BASE}/animals/tree/ancestors?animal_id={a1_id}", headers=headers2)
        assert r2.status_code == 200
        assert r2.get_json()["data"]["counts"]["nodes"] == 0

    def test_cache_invalidation_on_patch_orm_and_primary_image(self, app, client, auth_headers):
        with app.app_context():
            finca = Finca.query.first()
            _, breed = _seed_species_and_breed()
            padre = _make_animal("PADRE-INV", Sex.Macho, breed.id, finca.id)
            cria = _make_animal("CRIA-INV", Sex.Hembra, breed.id, finca.id)
            db.session.commit()
            padre_id, cria_id = padre.id, cria.id

        # 1. Calentar caché con fields personalizados y profundidad distinta (d=4)
        url = f"{BASE}/animals/tree/ancestors?animal_id={cria_id}&max_depth=4&fields=id,record,status,idFather,primary_image_url"
        r1 = client.get(url, headers=auth_headers)
        assert r1.status_code == 200
        assert r1.get_json()["data"]["counts"]["nodes"] == 1

        # 2. Mutar vía PATCH /animals/<id> conectando padre
        patch_resp = client.patch(
            f"{BASE}/animals/{cria_id}",
            json={"idFather": padre_id},
            headers=auth_headers,
        )
        assert patch_resp.status_code == 200

        r2 = client.get(url, headers=auth_headers)
        assert r2.status_code == 200
        assert r2.get_json()["data"]["counts"]["nodes"] == 2
        assert str(padre_id) in r2.get_json()["data"]["nodes"]

        # 3. Mutación directa ORM en el padre (cambio de estado) invalida caché
        with app.app_context():
            p_obj = Animals.query.get(padre_id)
            p_obj.update(status=AnimalStatus.Vendido)
            db.session.commit()

        r3 = client.get(url, headers=auth_headers)
        assert r3.get_json()["data"]["nodes"][str(padre_id)]["status"] == "Vendido"

        # 4. Cambiar imagen principal invalida caché
        with app.app_context():
            img = AnimalImages(
                animal_id=cria_id,
                finca_id=finca.id,
                filename="cria.webp",
                filepath="animals/cria/cria.webp",
                is_primary=False,
            )
            db.session.add(img)
            db.session.commit()
            img_id = img.id

        set_pri = client.put(f"{BASE}/animal-images/image/{img_id}/set-primary", headers=auth_headers)
        assert set_pri.status_code == 200
        r4 = client.get(url, headers=auth_headers)
        assert "cria.webp" in (r4.get_json()["data"]["nodes"][str(cria_id)]["primary_image_url"] or "")

    def test_descendants_multilevel_reproduction_genealogy_and_validation(
        self, app, client, auth_headers
    ):
        # Validación de parámetro requerido
        bad = client.get(f"{BASE}/animals/tree/ancestors", headers=auth_headers)
        assert bad.status_code == 400
        bad_d = client.get(f"{BASE}/animals/tree/descendants", headers=auth_headers)
        assert bad_d.status_code == 400

        with app.app_context():
            finca = Finca.query.first()
            _, breed = _seed_species_and_breed()
            toro = _make_animal("TORO-DESC", Sex.Macho, breed.id, finca.id)
            vaca = _make_animal("VACA-DESC", Sex.Hembra, breed.id, finca.id)
            hijo = _make_animal(
                "HIJO-DESC", Sex.Macho, breed.id, finca.id, idFather=toro.id, idMother=vaca.id
            )
            hija = _make_animal(
                "HIJA-DESC", Sex.Hembra, breed.id, finca.id, idFather=toro.id, idMother=vaca.id
            )
            nieto = _make_animal(
                "NIETO-DESC", Sex.Macho, breed.id, finca.id, idFather=hijo.id, idMother=hija.id
            )
            db.session.commit()
            toro_id, nieto_id = toro.id, nieto.id

        desc_resp = client.get(
            f"{BASE}/animals/tree/descendants?animal_id={toro_id}&max_depth=4",
            headers=auth_headers,
        )
        assert desc_resp.status_code == 200
        ddata = desc_resp.get_json()["data"]
        assert ddata["depth"] == 2
        assert ddata["counts"]["nodes"] == 4
        assert ddata["counts"]["edges"] == 4
        assert ddata["metrics"]["unique_count"] == 3
        assert ddata["metrics"]["cycle_detected"] is False
        assert str(nieto_id) in ddata["nodes"]

        # Endpoint compartido de reproducción
        repro_resp = client.get(
            f"{BASE}/reproduction/genealogy/{nieto_id}?depth=3&direction=both",
            headers=auth_headers,
        )
        assert repro_resp.status_code == 200
        rdata = repro_resp.get_json()["data"]
        assert rdata["ancestors"]["metrics"]["inbreeding_coefficient"] == 0.25
        assert rdata["descendants"]["metrics"]["unique_count"] == 0
