"""Cálculo determinista del coeficiente de consanguinidad de Sewall Wright (F)."""

from __future__ import annotations

from collections.abc import Hashable, Mapping
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from app.utils.pedigree_metrics import PedigreeLinks


def _fill_parent_slot(
    eff: dict[Hashable, list[Hashable | None]],
    aid: int,
    idx: int,
    direct_id: int | None,
    gp_father: int | None,
    gp_mother: int | None,
    v_prefix: str,
    valid_ids: set[int],
) -> None:
    if direct_id is not None and direct_id in valid_ids:
        eff[aid][idx] = direct_id
        return
    gp_f = gp_father if gp_father in valid_ids else None
    gp_m = gp_mother if gp_mother in valid_ids else None
    if gp_f is not None or gp_m is not None:
        vnode = (v_prefix, aid)
        eff[aid][idx] = vnode
        eff[vnode] = [gp_f, gp_m]


def _complete_direct_parent(
    eff: dict[Hashable, list[Hashable | None]],
    parent_id: int | None,
    gp_father: int | None,
    gp_mother: int | None,
    valid_ids: set[int],
) -> None:
    if parent_id is None or parent_id not in eff:
        return
    entry = eff[parent_id]
    if entry[0] is None and gp_father in valid_ids and gp_father != parent_id:
        entry[0] = gp_father
    if entry[1] is None and gp_mother in valid_ids and gp_mother != parent_id:
        entry[1] = gp_mother


def _build_effective_parents(
    links_by_id: Mapping[int, PedigreeLinks],
) -> dict[Hashable, tuple[Hashable | None, Hashable | None]]:
    """Arma mapa de padres efectivos incluyendo nodos puente para abuelos sin enlace directo."""
    valid_ids = set(links_by_id.keys())
    eff: dict[Hashable, list[Hashable | None]] = {}
    for aid, link in links_by_id.items():
        eff.setdefault(aid, [None, None])
        _fill_parent_slot(
            eff, aid, 0, link.father_id, link.father_father_id, link.father_mother_id, "vf", valid_ids
        )
        _fill_parent_slot(
            eff, aid, 1, link.mother_id, link.mother_father_id, link.mother_mother_id, "vm", valid_ids
        )

    for link in links_by_id.values():
        _complete_direct_parent(eff, link.father_id, link.father_father_id, link.father_mother_id, valid_ids)
        _complete_direct_parent(eff, link.mother_id, link.mother_father_id, link.mother_mother_id, valid_ids)

    return {k: (v[0], v[1]) for k, v in eff.items()}


def compute_wright_inbreeding(
    root_id: int,
    links_by_id: Mapping[int, PedigreeLinks],
    max_path_depth: int = 20,
) -> float:
    """Calcula el coeficiente de consanguinidad de Sewall Wright (F) con protección de ciclos."""
    if root_id not in links_by_id:
        return 0.0

    eff_parents = _build_effective_parents(links_by_id)
    f_memo: dict[Hashable, float] = {}
    in_progress: set[Hashable] = set()

    def _simple_paths(start: Hashable, blocked: Hashable) -> dict[Hashable, list[tuple[Hashable, ...]]]:
        by_anc: dict[Hashable, list[tuple[Hashable, ...]]] = {}
        stack: list[tuple[Hashable, tuple[Hashable, ...]]] = [(start, (start,))]
        while stack:
            curr, path = stack.pop()
            by_anc.setdefault(curr, []).append(path)
            if len(path) - 1 >= max_path_depth:
                continue
            p_father, p_mother = eff_parents.get(curr, (None, None))
            for parent in (p_father, p_mother):
                if parent is None or parent == blocked or parent in path:
                    continue
                stack.append((parent, path + (parent,)))
        return by_anc

    def _inbreeding(node: Hashable) -> float:
        if node in f_memo:
            return f_memo[node]
        if node in in_progress:
            return 0.0
        sire, dam = eff_parents.get(node, (None, None))
        if sire is None or dam is None or sire == dam:
            f_memo[node] = 0.0
            return 0.0

        in_progress.add(node)
        sire_by_anc = _simple_paths(sire, node)
        dam_by_anc = _simple_paths(dam, node)
        common_ancestors = set(sire_by_anc.keys()) & set(dam_by_anc.keys())

        total_f = 0.0
        for anc in common_ancestors:
            f_anc = _inbreeding(anc)
            for p1 in sire_by_anc[anc]:
                prefix1 = set(p1[:-1])
                for p2 in dam_by_anc[anc]:
                    prefix2 = set(p2[:-1])
                    if anc not in prefix1 and anc not in prefix2 and prefix1.isdisjoint(prefix2):
                        n1 = len(p1) - 1
                        n2 = len(p2) - 1
                        total_f += (0.5 ** (n1 + n2 + 1)) * (1.0 + f_anc)

        in_progress.remove(node)
        f_memo[node] = total_f
        return total_f

    return round(_inbreeding(root_id), 6)
