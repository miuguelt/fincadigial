"""Constructores de datos semilla para vacunas y medicamentos veterinarios."""

from app.models.vaccines import VaccineType


def build_vaccines_data(route_map: dict, disease_map: dict) -> list[dict]:
    """Construye la lista de vacunas vinculadas a rutas y enfermedades."""
    im_route = route_map["Intramuscular"]
    sc_route = route_map["Subcutánea"]

    def _dis_id(name: str):
        disease = disease_map.get(name)
        return disease.id if disease else None

    return [
        {
            "name": "Vacuna Bivalente Antiaftosa (Ciclo ICA)",
            "dosis": "2 ml SC o IM",
            "route_administration_id": sc_route.id,
            "vaccination_interval": "6 meses (Ciclos Oficiales ICA)",
            "type": VaccineType.Inactivada,
            "national_plan": "Sí (Obligatoria)",
            "target_disease_id": _dis_id("Fiebre Aftosa"),
        },
        {
            "name": "Vacuna Brucelosis Cepa 19",
            "dosis": "2 ml SC",
            "route_administration_id": sc_route.id,
            "vaccination_interval": "Dosis única (Terneras 3-9 meses)",
            "type": VaccineType.Atenuada,
            "national_plan": "Sí (Obligatoria)",
            "target_disease_id": _dis_id("Brucelosis Bovina"),
        },
        {
            "name": "Vacuna Brucelosis RB51",
            "dosis": "2 ml SC",
            "route_administration_id": sc_route.id,
            "vaccination_interval": "Dosis única / Revacunación hembras",
            "type": VaccineType.Atenuada,
            "national_plan": "Sí (Obligatoria)",
            "target_disease_id": _dis_id("Brucelosis Bovina"),
        },
        {
            "name": "Vacuna Polivalente Clostridial 10 Vías",
            "dosis": "5 ml SC o IM",
            "route_administration_id": sc_route.id,
            "vaccination_interval": "Anual (Primo-vacunación 2 dosis separadas 21 días)",
            "type": VaccineType.Toxoide,
            "national_plan": "Recomendada",
            "target_disease_id": _dis_id("Carbón Sintomático (Mancha)"),
        },
        {
            "name": "Vacuna Antirrábica Bovina (Biológica)",
            "dosis": "2 ml IM o SC",
            "route_administration_id": im_route.id,
            "vaccination_interval": "Anual en zonas de foco/riesgo de murciélago",
            "type": VaccineType.Inactivada,
            "national_plan": "Obligatoria en focos ICA",
            "target_disease_id": _dis_id("Rabia Silvestre Bovina"),
        },
        {
            "name": "Vacuna Complejo Reproductivo (Bovi-Shield Gold / Reproguard)",
            "dosis": "2 ml o 5 ml IM",
            "route_administration_id": im_route.id,
            "vaccination_interval": "Anual (30-60 días antes del servicio)",
            "type": VaccineType.Inactivada,
            "national_plan": "Recomendada",
            "target_disease_id": _dis_id("Rinotraqueítis Infecciosa Bovina (IBR)"),
        },
        {
            "name": "Vacuna Complejo Respiratorio Terneros (CattleMaster / RespiShield)",
            "dosis": "2 ml SC",
            "route_administration_id": sc_route.id,
            "vaccination_interval": "Semestral o pre-destete",
            "type": VaccineType.Subunidad,
            "national_plan": "Recomendada",
            "target_disease_id": _dis_id("Complejo Respiratorio Bovino (Neumonía)"),
        },
        {
            "name": "Vacuna contra Estomatitis Vesicular",
            "dosis": "2 ml SC",
            "route_administration_id": sc_route.id,
            "vaccination_interval": "Semestral en zonas de alto riesgo",
            "type": VaccineType.Inactivada,
            "national_plan": "Control brotes ICA",
            "target_disease_id": _dis_id("Estomatitis Vesicular"),
        },
        {
            "name": "Vacuna Leptospira 6 Cepas",
            "dosis": "2 ml SC o IM",
            "route_administration_id": sc_route.id,
            "vaccination_interval": "Semestral en trópico húmedo",
            "type": VaccineType.Inactivada,
            "national_plan": "Recomendada",
            "target_disease_id": _dis_id("Leptospirosis Bovina"),
        },
        {
            "name": "Hemovacuna Vivat (Anaplasma + Babesia ICA)",
            "dosis": "2 ml SC",
            "route_administration_id": sc_route.id,
            "vaccination_interval": "Dosis única terneros 3 a 9 meses",
            "type": VaccineType.Atenuada,
            "national_plan": "Trópico Bajo",
            "target_disease_id": _dis_id("Anaplasmosis Bovina"),
        },
    ]


def build_medications_data(route_map: dict) -> list[dict]:
    """Construye la lista de medicamentos veterinarios vinculados a sus rutas."""
    im_route = route_map["Intramuscular"]
    sc_route = route_map["Subcutánea"]
    iv_route = route_map["Intravenosa"]
    oral_route = route_map["Oral"]
    topica_route = route_map["Tópica"]
    mamaria_route = route_map["Intramamaria"]

    return [
        {
            "name": "Oxitetraciclina L.A. 200 mg/ml (Terramicina LA)",
            "description": "Antibiótico de amplio espectro de larga acción (72 horas de efecto por dosis).",
            "route_administration_id": im_route.id,
            "indications": "Tratamiento de anaplasmosis, neumonías, pedera, leptospirosis y heridas infectadas.",
        },
        {
            "name": "Penicilina G Procaínica + Estreptomicina (Combiotico)",
            "description": "Antibiótico sinérgico bactericida amplio espectro.",
            "route_administration_id": im_route.id,
            "indications": "Infecciones estreptocócicas y estafilocócicas, carbón sintomático, edema maligno, metritis.",
        },
        {
            "name": "Florfenicol 300 mg/ml (Nuflor / Florgan)",
            "description": "Antibiótico sintético de alta penetración tisular en tejido pulmonar.",
            "route_administration_id": im_route.id,
            "indications": "Tratamiento de elección para Complejo Respiratorio Bovino (Neumonía severa), queratoconjuntivitis y pedera.",
        },
        {
            "name": "Amoxicilina Trihidrato L.A. 150 mg/ml",
            "description": "Antibiótico betalactámico bactericida de larga acción.",
            "route_administration_id": im_route.id,
            "indications": "Infecciones gastrointestinales, respiratorias, urinarias y prevención de infecciones postparto.",
        },
        {
            "name": "Ceftiofur Clorhidrato 50 mg/ml (Excenel LA)",
            "description": "Cefalosporina de 3ra generación. Cero días de tiempo de retiro en leche.",
            "route_administration_id": im_route.id,
            "indications": "Metritis aguda postparto, pododermatitis interdigital y neumonías en vacas en lactancia activa.",
        },
        {
            "name": "Ivermectina 1% (Ivomec / Baymec)",
            "description": "Antiparasitario endectocida sistémico (acción contra parásitos internos y externos).",
            "route_administration_id": sc_route.id,
            "indications": "Control de gusanos gastrointestinales, pulmonares, nuche (tórsalo), garrapatas y piojos chupadores.",
        },
        {
            "name": "Ivermectina 3.15% L.A. (Ivomec Gold)",
            "description": "Antiparasitario concentrado de liberación prolongada hasta 120 días.",
            "route_administration_id": sc_route.id,
            "indications": "Control prolongado de ectoparásitos y endoparásitos en lotes de levante y ceba.",
        },
        {
            "name": "Doramectina 1% (Dectomax)",
            "description": "Endectocida de alta biodisponibilidad y persistencia tisular.",
            "route_administration_id": sc_route.id,
            "indications": "Tratamiento y prevención de miasis (gusaneras en ombligo/castración), ácaros de la sarna y parásitos.",
        },
        {
            "name": "Albendazol 25% + Cobalto (Valbazen 25Co)",
            "description": "Antiparasitario oral de amplio espectro nematocida, cestocida y fasciolicida.",
            "route_administration_id": oral_route.id,
            "indications": "Tratamiento de parásitos gastrointestinales, pulmonares, tenias y Fasciola hepatica (alicuya).",
        },
        {
            "name": "Fenbendazol 10% (Panacur 10%)",
            "description": "Antihelmíntico oral de alta seguridad reproductiva.",
            "route_administration_id": oral_route.id,
            "indications": "Control de parásitos gastrointestinales en vacas gestantes, terneros neonatos y novillas.",
        },
        {
            "name": "Levamisol 12% (Ripercol L 12%)",
            "description": "Antiparasitario inyectable y potente inmunoestimulante inespecífico.",
            "route_administration_id": sc_route.id,
            "indications": "Parásitos gastrointestinales y pulmonares; estimulación de defensas previa a vacunaciones.",
        },
        {
            "name": "Diminazeno Diaceturato 70 mg/ml (Berenil / Ganaseg)",
            "description": "Agente quimioterapéutico específico hemotrópico.",
            "route_administration_id": im_route.id,
            "indications": "Tratamiento curativo directo de Babesiosis (Babesia bovis/bigemina) y Tripanosomiasis (Trypanosoma vivax).",
        },
        {
            "name": "Imidocarb Dipropionato 120 mg/ml (Imizol)",
            "description": "Hematicida antiprotozoario de larga acción.",
            "route_administration_id": sc_route.id,
            "indications": "Tratamiento curativo y preventivo de la Fiebre de Garrapata (Babesia) y Anaplasmosis en ganado introducido a trópico.",
        },
        {
            "name": "Dexametasona 2 mg/ml (Azium)",
            "description": "Corticosteroide antiinflamatorio, antialérgico y gluconeogénico de alta potencia.",
            "route_administration_id": im_route.id,
            "indications": "Tratamiento de inflamaciones agudas, ketosis/cetosis bovina, reacciones alérgicas y choques anafilácticos.",
        },
        {
            "name": "Flunixin Meglumine 50 mg/ml (Banamine / Finadyne)",
            "description": "Antiinflamatorio no esteroideo (AINE), analgésico y antipirético potente sin efecto inmunosupresor.",
            "route_administration_id": iv_route.id,
            "indications": "Tratamiento de dolor agudo, fiebre en neumonías, mastitis agudas endotóxicas y cólicos.",
        },
        {
            "name": "Meloxicam 20 mg/ml (Metacam)",
            "description": "AINE preferencial COX-2 de larga duración (hasta 48h por dosis).",
            "route_administration_id": sc_route.id,
            "indications": "Alivio del dolor e inflamación en diarreas del ternero, descorne, castración y cojeras.",
        },
        {
            "name": "Dipirona Sódica 500 mg/ml (Novalcina)",
            "description": "Analgésico, antiespasmódico visceral y antipirético de acción rápida.",
            "route_administration_id": im_route.id,
            "indications": "Control inmediato de la fiebre alta, dolores espasmódicos intestinales/uterinos y cólicos.",
        },
        {
            "name": "Complejo B + Vitamina B12 (Belamyl / Catosal)",
            "description": "Reconstituyente vitamínico, hematopoyético y estimulante del metabolismo.",
            "route_administration_id": im_route.id,
            "indications": "Tratamiento de anemias, debilidad, convalecencia post-enfermedad y estimulación del apetito.",
        },
        {
            "name": "Calcio + Fósforo + Magnesio + Dextrosa (Calphon Forte)",
            "description": "Solución mineral inyectable reconstituyente de rápida asimilación.",
            "route_administration_id": iv_route.id,
            "indications": "Tratamiento de emergencia para la Fiebre de Leche (hipocalcemia), tetania grasera y colapso metabólico postparto.",
        },
        {
            "name": "Vitamina ADE Inyectable (Vigantol ADE Fuerte)",
            "description": "Suplemento concentrado de vitaminas liposolubles A, D3 y E.",
            "route_administration_id": im_route.id,
            "indications": "Preparación de vacas para el empadre/IA, prevención de retención placentaria y raquitismo en terneros.",
        },
        {
            "name": "Oxitocina 10 UI/ml",
            "description": "Hormona promotora de la contracción del músculo liso uterino y miometrial.",
            "route_administration_id": im_route.id,
            "indications": "Inducción de la bajada de la leche en vacas duras, auxilio en retención de placenta y evacuación de metritis.",
        },
        {
            "name": "Cefapirina Intramamaria Secado (Cefa-Sec)",
            "description": "Tubo intramamario con antibiótico de liberación lenta para periodo seco.",
            "route_administration_id": mamaria_route.id,
            "indications": "Tratamiento y prevención de mastitis subclínica durante el periodo de secado (60 días preparto).",
        },
        {
            "name": "Curagusan / Larvicida Aerosol Tópico (Azul de Metileno)",
            "description": "Antiséptico, desinfectante, cicatrizante y repelente de moscas en spray.",
            "route_administration_id": topica_route.id,
            "indications": "Tratamiento de curaciones de ombligo en neonatos, heridas de descorne, castraciones y prevención de gusaneras.",
        },
    ]
