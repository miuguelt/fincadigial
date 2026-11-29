"""Pruebas unitarias exhaustivas para el motor puro de cálculo genealógico (Tier 1)."""

import pytest

from app.utils.pedigree_metrics import (
    PedigreeLinks,
    build_ancestor_slots,
    build_descendant_graph,
    compute_ancestor_metrics,
    compute_descendant_metrics,
    compute_wright_inbreeding,
)


class TestBuildAncestorSlots:
    def test_missing_root_and_zero_depth(self):
        slots, edges, depth, cycle = build_ancestor_slots(999, {}, 5)
        assert slots == {}
        assert edges == []
        assert depth == 0
        assert cycle is False

        links = {1: PedigreeLinks(father_id=2, mother_id=3), 2: PedigreeLinks(), 3: PedigreeLinks()}
        slots0, edges0, depth0, cycle0 = build_ancestor_slots(1, links, 0)
        assert list(slots0.keys()) == [1]
        assert slots0[1]["branch"] == "root"
        assert slots0[1]["relation"] == "root"
        assert edges0 == []
        assert depth0 == 0
        assert cycle0 is False

    def test_normal_two_generation_tree_branches_and_slots(self):
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=4, mother_id=5),
            3: PedigreeLinks(father_id=6, mother_id=7),
            4: PedigreeLinks(),
            5: PedigreeLinks(),
            6: PedigreeLinks(),
            7: PedigreeLinks(),
        }
        slots, edges, depth, cycle = build_ancestor_slots(1, links, 3)
        assert depth == 2
        assert cycle is False
        assert set(slots.keys()) == {1, 2, 3, 4, 5, 6, 7}
        assert slots[2]["branch"] == "paternal"
        assert slots[4]["branch"] == "paternal"
        assert slots[5]["branch"] == "paternal"
        assert slots[3]["branch"] == "maternal"
        assert slots[6]["branch"] == "maternal"
        assert slots[7]["branch"] == "maternal"
        assert all(not s["repeated"] for s in slots.values())
        assert len(edges) == 6

    def test_only_mother_without_father_preserves_maternal_branch(self):
        links = {
            1: PedigreeLinks(father_id=None, mother_id=3),
            3: PedigreeLinks(father_id=6, mother_id=7),
            6: PedigreeLinks(),
            7: PedigreeLinks(),
        }
        slots, edges, depth, cycle = build_ancestor_slots(1, links, 3)
        assert depth == 2
        assert cycle is False
        assert 2 not in slots
        assert set(slots.keys()) == {1, 3, 6, 7}
        assert slots[3]["branch"] == "maternal"
        assert slots[6]["branch"] == "maternal"
        assert slots[6]["relation"] == "father"
        assert slots[7]["branch"] == "maternal"
        assert slots[7]["relation"] == "mother"
        assert edges == [
            {"from": 3, "to": 1, "relation": "mother"},
            {"from": 6, "to": 3, "relation": "father"},
            {"from": 7, "to": 3, "relation": "mother"},
        ]

    def test_deep_grandparent_columns_backup_and_completion(self):
        # Caso A: sin idFather, pero con idFatherFather/idFatherMother;
        # Caso B: idMother sí existe pero no tiene padres propios, los completa idMotherFather.
        links = {
            1: PedigreeLinks(
                father_id=None,
                mother_id=3,
                father_father_id=40,
                father_mother_id=50,
                mother_father_id=60,
                mother_mother_id=None,
            ),
            3: PedigreeLinks(father_id=None, mother_id=70),
            40: PedigreeLinks(father_id=80),
            50: PedigreeLinks(),
            60: PedigreeLinks(),
            70: PedigreeLinks(),
            80: PedigreeLinks(),
        }
        # Con max_depth=1 no debe bajar a generación 2 (abuelos)
        slots_d1, _, depth_d1, _ = build_ancestor_slots(1, links, 1)
        assert set(slots_d1.keys()) == {1, 3}
        assert depth_d1 == 1

        # Con max_depth=3 usa respaldo paterno en slots 4,5 (y bisabuelo 8) y completa madre en 6
        slots, edges, depth, cycle = build_ancestor_slots(1, links, 3)
        assert depth == 3
        assert cycle is False
        assert slots[4]["animal_id"] == 40
        assert slots[4]["branch"] == "paternal"
        assert slots[4]["generation"] == 2
        assert slots[5]["animal_id"] == 50
        assert slots[8]["animal_id"] == 80
        assert slots[3]["animal_id"] == 3
        assert slots[6]["animal_id"] == 60
        assert slots[7]["animal_id"] == 70
        assert {"from": 60, "to": 3, "relation": "father"} in edges
        assert {"from": 70, "to": 3, "relation": "mother"} in edges
        assert {"from": 80, "to": 40, "relation": "father"} in edges

    def test_consanguinity_keeps_repeated_slots_and_dedupes_edges(self):
        # Toro 10 es padre de 2 y de 3; además 10 tiene padre 20.
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=10, mother_id=11),
            3: PedigreeLinks(father_id=10, mother_id=12),
            10: PedigreeLinks(father_id=20),
            11: PedigreeLinks(),
            12: PedigreeLinks(),
            20: PedigreeLinks(),
        }
        slots, edges, depth, cycle = build_ancestor_slots(1, links, 4)
        assert cycle is False
        assert depth == 3
        # 10 aparece en ranura 4 (paterna) y ranura 6 (materna); 20 en ranura 8 y 12
        assert slots[4]["animal_id"] == 10
        assert slots[6]["animal_id"] == 10
        assert slots[4]["repeated"] is True
        assert slots[6]["repeated"] is True
        assert slots[8]["animal_id"] == 20
        assert slots[12]["animal_id"] == 20
        assert slots[8]["repeated"] is True
        assert slots[12]["repeated"] is True
        # La arista 20 -> 10 no se duplica aunque 10 ocupe 2 ranuras
        assert edges.count({"from": 20, "to": 10, "relation": "father"}) == 1

    def test_cycle_prevention_breaks_direct_and_grandparent_cycles(self):
        # Ciclo directo 1 -> 2 -> 1 y ciclo en respaldo de abuelo 3 -> (mother_father=1)
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=1, mother_id=None),
            3: PedigreeLinks(father_id=None, mother_id=None, mother_father_id=1),
        }
        slots, edges, depth, cycle = build_ancestor_slots(1, links, 5)
        assert cycle is True
        assert set(slots.keys()) == {1, 2, 3}
        assert depth == 1
        assert {"from": 1, "to": 2, "relation": "father"} not in edges


class TestWrightInbreeding:
    def test_unrelated_and_missing_root(self):
        assert compute_wright_inbreeding(99, {}) == 0.0
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(),
            3: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, links) == 0.0

    def test_half_siblings_mating(self):
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=10, mother_id=11),
            3: PedigreeLinks(father_id=10, mother_id=12),
            10: PedigreeLinks(),
            11: PedigreeLinks(),
            12: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, links) == pytest.approx(0.125)

    def test_full_siblings_mating(self):
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=10, mother_id=11),
            3: PedigreeLinks(father_id=10, mother_id=11),
            10: PedigreeLinks(),
            11: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, links) == pytest.approx(0.25)

    def test_parent_offspring_mating(self):
        # Padre 2 también es padre de la madre 3
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=20, mother_id=21),
            3: PedigreeLinks(father_id=2, mother_id=22),
            20: PedigreeLinks(),
            21: PedigreeLinks(),
            22: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, links) == pytest.approx(0.25)

    def test_first_cousins_mating(self):
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=4, mother_id=5),
            3: PedigreeLinks(father_id=6, mother_id=7),
            # 4 y 7 son hermanos completos hijos de 10 y 11
            4: PedigreeLinks(father_id=10, mother_id=11),
            7: PedigreeLinks(father_id=10, mother_id=11),
            5: PedigreeLinks(),
            6: PedigreeLinks(),
            10: PedigreeLinks(),
            11: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, links) == pytest.approx(0.0625)

    def test_inbred_common_ancestor_and_intercepting_ancestor(self):
        # Ancestro común 10 es producto de hermanos completos (F_10 = 0.25);
        # 2 y 3 son medios hermanos por 10 => F_1 = 0.125 * (1 + 0.25) = 0.15625
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=10, mother_id=11),
            3: PedigreeLinks(father_id=10, mother_id=12),
            10: PedigreeLinks(father_id=20, mother_id=21),
            20: PedigreeLinks(father_id=30, mother_id=31),
            21: PedigreeLinks(father_id=30, mother_id=31),
            11: PedigreeLinks(),
            12: PedigreeLinks(),
            30: PedigreeLinks(),
            31: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, links) == pytest.approx(0.15625)

    def test_grandparent_backup_columns_contribute_to_wright_f(self):
        # Sin padres directos en 1, pero abuelo paterno = abuelo materno = 10
        links = {
            1: PedigreeLinks(father_father_id=10, mother_father_id=10),
            10: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, links) == pytest.approx(0.125)

        # Padres directos sin enlaces propios completados desde columnas de abuelos de la cría
        completed_links = {
            1: PedigreeLinks(
                father_id=2,
                mother_id=3,
                father_father_id=10,
                father_mother_id=11,
                mother_father_id=10,
                mother_mother_id=12,
            ),
            2: PedigreeLinks(),
            3: PedigreeLinks(),
            10: PedigreeLinks(),
            11: PedigreeLinks(),
            12: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, completed_links) == pytest.approx(0.125)

    def test_same_side_inbreeding_gives_zero_f_for_root_and_cycle_safe(self):
        # Solo lado paterno consanguíneo -> F_root = 0, pero repeated_ancestor_ids no vacío
        links = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=4, mother_id=5),
            4: PedigreeLinks(father_id=10),
            5: PedigreeLinks(father_id=10),
            3: PedigreeLinks(),
            10: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, links) == 0.0
        # Límite max_path_depth=1 corta rutas profundas sin error
        assert compute_wright_inbreeding(1, links, max_path_depth=1) == 0.0
        slots, _, _, _ = build_ancestor_slots(1, links, 4)
        metrics = compute_ancestor_metrics(slots, 4, 0.0, False)
        assert metrics["repeated_ancestor_ids"] == [10]
        assert metrics["has_consanguinity"] is True
        assert metrics["completeness_pct"] == pytest.approx(round((6 / 30) * 100, 2))

        # Ciclo mutuo en ancestros comunes (4 -> 5,6 -> 7 -> 8,9 -> 4) activa guarda in_progress
        cyclic = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=4),
            3: PedigreeLinks(father_id=4),
            4: PedigreeLinks(father_id=5, mother_id=6),
            5: PedigreeLinks(father_id=7),
            6: PedigreeLinks(father_id=7),
            7: PedigreeLinks(father_id=8, mother_id=9),
            8: PedigreeLinks(father_id=4),
            9: PedigreeLinks(father_id=4),
        }
        val = compute_wright_inbreeding(1, cyclic)
        assert isinstance(val, float)
        assert val >= 0.0

        # Doble ruta por ancestro intermedio B(4) -> A(10): B intercepta a A
        intercept = {
            1: PedigreeLinks(father_id=2, mother_id=3),
            2: PedigreeLinks(father_id=4),
            3: PedigreeLinks(father_id=4),
            4: PedigreeLinks(father_id=10),
            10: PedigreeLinks(),
        }
        assert compute_wright_inbreeding(1, intercept) == pytest.approx(0.125)


class TestDescendantsAndMetrics:
    def test_descendant_graph_multilevel_diamond_and_cycle(self):
        # Diamante válido con arista duplicada en entrada y tope de profundidad
        children_diamond = {
            1: [(2, 1, None), (2, 1, None), (3, None, 1)],
            2: [(4, 2, 3), (4, 2, 3)],
            3: [(4, 2, 3)],
            4: [(5, 4, None)],
        }
        nodes, edges, depth, cycle = build_descendant_graph(1, children_diamond, 2)
        assert nodes == {1, 2, 3, 4}
        assert depth == 2
        assert cycle is False
        assert len(edges) == 4

        # Ciclo real: 1 -> 2 -> 1 y 2 -> 2
        children_cycle = {
            1: [(2, 1, None)],
            2: [(1, 2, None), (2, 2, None)],
        }
        nodes_c, edges_c, depth_c, cycle_c = build_descendant_graph(1, children_cycle, 5)
        assert nodes_c == {1, 2}
        assert depth_c == 1
        assert cycle_c is True
        assert edges_c == [{"from": 1, "to": 2, "relation": "father"}]

    def test_metrics_helpers(self):
        m_anc = compute_ancestor_metrics({}, 0, 0.0, False)
        assert m_anc["completeness_pct"] == 0.0
        assert m_anc["total_slots_expected"] == 0
        assert m_anc["has_consanguinity"] is False

        m_desc = compute_descendant_metrics(4, True)
        assert m_desc["completeness_pct"] is None
        assert m_desc["unique_count"] == 4
        assert m_desc["cycle_detected"] is True
