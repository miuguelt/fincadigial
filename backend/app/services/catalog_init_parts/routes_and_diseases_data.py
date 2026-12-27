"""Datos semilla de rutas de administración y enfermedades bovinas (Colombia)."""

ROUTES_DATA: list[dict[str, str]] = [
    {
        "name": "Intramuscular",
        "description": "Inyección profunda en masa muscular (cuello/tabla del cuello o glúteo).",
    },
    {
        "name": "Subcutánea",
        "description": "Inyección en el tejido celular subcutáneo (pliegue del cuello o detrás de paleta).",
    },
    {
        "name": "Intravenosa",
        "description": "Infusión directa en la vena yugular o mamaria (vías rápidas/emergencia).",
    },
    {
        "name": "Oral",
        "description": "Administración por vía bucal (drench, pistolas de drenching, bolos o alimento).",
    },
    {
        "name": "Tópica",
        "description": "Aplicación directa sobre piel, pelaje o pezuñas (pour-on, baños de aspersión/inmersión).",
    },
    {
        "name": "Intramamaria",
        "description": "Infusión directa por el esfínter del pezón a la cisterna de la ubre (secado o lactancia).",
    },
    {
        "name": "Intrauterina",
        "description": "Infusión o lavado antiséptico/antibiótico directo en el cuerpo o cuernos uterinos.",
    },
    {
        "name": "Intraruminal",
        "description": "Aplicación directa al rumen por punción o sonda en el ijar izquierdo.",
    },
    {
        "name": "Oftálmica",
        "description": "Aplicación de pomada o solución en el saco conjuntival del ojo.",
    },
    {
        "name": "Epidural",
        "description": "Anestesia o analgesia epidural entre la última vértebra sacra y primera caudal.",
    },
]

DISEASES_DATA: list[dict[str, str]] = [
    {
        "name": "Fiebre Aftosa",
        "symptoms": "Fiebre alta (40-41°C), vesículas/aftas en lengua, encías, rodetes coronarios y pezones, salivación profusa y cojera.",
        "details": "Enfermedad viral (Aftovirus) altamente contagiosa. Notificación obligatoria inmediata al ICA. Sujeta a Plan Nacional de Erradicación.",
    },
    {
        "name": "Brucelosis Bovina",
        "symptoms": "Aborto en el último tercio de gestación, retención placentaria, metritis, nacimientos débiles y orquitis en machos.",
        "details": "Bacteriana (Brucella abortus). Zoonosis crítica. Sujeta al Plan Oficial de Control y a la certificación sanitaria de predios libres ante el ICA.",
    },
    {
        "name": "Tuberculosis Bovina",
        "symptoms": "Tos crónica progresiva, pérdida gradual de peso, dificultad respiratoria, ganglios linfáticos infartados.",
        "details": "Bacteriana (Mycobacterium bovis). Enfermedad granulomatosa crónica zoonótica. Notificación obligatoria e insostenible en lecherías.",
    },
    {
        "name": "Rabia Silvestre Bovina",
        "symptoms": "Incoordinación, parálisis del tren posterior, salivación excesiva, agresividad o abatimiento, tenesmo y muerte.",
        "details": "Viral (Lyssavirus) transmitida por mordedura del murciélago vampiro (Desmodus rotundus). Vacunación obligatoria en zonas de foco/riesgo.",
    },
    {
        "name": "Estomatitis Vesicular",
        "symptoms": "Vesículas y erosiones en mucosa oral, lengua, pezones y pezuñas, salivación y caída marcada en leche.",
        "details": "Viral (Vesiculovirus, cepas New Jersey e Indiana). Clínicamente indistinguible de Aftosa; requiere diagnóstico de laboratorio ICA.",
    },
    {
        "name": "Carbón Bacteridiano (Ántrax)",
        "symptoms": "Muerte súbita, ausencia de rigor mortis, salida de sangre oscura por orificios naturales (nariz, ano), meteorismo rápido.",
        "details": "Bacteriana (Bacillus anthracis). Esporulada de alta persistencia en suelo. Prohibido realizar necropsia por riesgo de esporulación zoonótica.",
    },
    {
        "name": "Carbón Sintomático (Mancha)",
        "symptoms": "Cojera severa, hinchazón crepitante y dolorosa en grandes masas musculares (pierna, paleta), fiebre alta y muerte súbita.",
        "details": "Bacteriana (Clostridium chauvoei). Infección endógena por esporas clostridiales en terneros y novillos en desarrollo.",
    },
    {
        "name": "Edema Maligno",
        "symptoms": "Edema blando y caliente en heridas quirúrgicas o traumáticas, gangrena subcutánea, depresión profunda y muerte en 24-48h.",
        "details": "Infección clostridial polimicrobiana (Clostridium septicum, novyi, sordellii). Asociada a agujas sucias o descastes sin asepsia.",
    },
    {
        "name": "Mastitis Clínica",
        "symptoms": "Ubre inflamada, roja y caliente; leche anormal con grumos, coágulos, suero o sangre; fiebre y pérdida del apetito.",
        "details": "Infección bacteriana (Staphylococcus aureus, Streptococcus uberis, E. coli). Pérdida económica severa por descarte de leche y tratamientos.",
    },
    {
        "name": "Mastitis Subclínica",
        "symptoms": "Sin síntomas visibles en la ubre o leche, pero con recuento de células somáticas (RCS) > 200,000 cel/ml y prueba CMT positiva.",
        "details": "Infección latente que reduce entre 10% y 25% la producción total de leche de la vaca sin ser detectada a simple vista.",
    },
    {
        "name": "Anaplasmosis Bovina",
        "symptoms": "Fiebre alta (40°C), anemia severa (mucosas pálidas), ictericia (ojos amarillos), estreñimiento con heces oscuras y agresividad por anoxia cerebral.",
        "details": "Rickettsial (Anaplasma marginale) intraeritrocitaria. Transmitida por garrapatas (Rhipicephalus microplus) y vectores mecánicos (tábanos, agujas).",
    },
    {
        "name": "Babesiosis Bovina (Fiebre de Garrapata)",
        "symptoms": "Fiebre intensa, anemia, ictericia y hemoglobinuria característica (orina de color rojo oscuro o café), debilidad extrema.",
        "details": "Parasitaria (Babesia bovis / Babesia bigemina) intraeritrocitaria. Transmitida exclusivamente por la garrapata del ganado.",
    },
    {
        "name": "Tripanosomiasis Bovina (Seca)",
        "symptoms": "Anemia progresiva, emaciación severa (secadera), edema submandibular (papera) y ventral, lagrimeo y caída reproductiva.",
        "details": "Protozoario hemotrópico (Trypanosoma vivax / evansi). Transmitido mecánicamente por tábanos (Tabanus spp.) y moscas (Stomoxys calcitrans).",
    },
    {
        "name": "Leptospirosis Bovina",
        "symptoms": "Abortos en cualquier tercio de gestación, síndrome de leche flácida/amarilla ensangrentada, ictericia y hemoglobinuria en terneros.",
        "details": "Bacteriana (Leptospira interrogans, serovares Hardjo, Pomona, Canicola). Transmitida por orina de roedores y aguas contaminadas. Zoonosis.",
    },
    {
        "name": "Rinotraqueítis Infecciosa Bovina (IBR)",
        "symptoms": "Secreción nasal y ocular purulenta, hiperemia en mucosa nasal ('nariz roja'), abortos, vulvovaginitis pustular y caquexia.",
        "details": "Viral (Herpesvirus bovino tipo 1 - BoHV-1). Causa importante del Complejo Reproductivo y Respiratorio Bovino.",
    },
    {
        "name": "Diarrea Viral Bovina (DVB)",
        "symptoms": "Diarrea profusa, erosiones en boca y hocico, problemas reproductivos (reabsorción, aborto, malformaciones) y terneros inmunotolerantes (PI).",
        "details": "Viral (Pestivirus). Inmunosupresor severo que facilita la entrada de otras enfermedades en el ganado.",
    },
    {
        "name": "Complejo Respiratorio Bovino (Neumonía)",
        "symptoms": "Tos frecuente, secreción mucopurulenta bilateral, polipnea (respiración rápida), fiebre, orejas gachas y aislamiento.",
        "details": "Multifactorial (Pasteurella multocida, Mannheimia haemolytica, Histophilus somni + virus IBR/PI3/BRSV) detonado por estrés/transporte.",
    },
    {
        "name": "Diarrea Neonatal del Ternero (DNT)",
        "symptoms": "Heces líquidas amarillas o blancas, deshidratación rápida (ojos undidos), debilidad para levantarse y acidosis metabólica.",
        "details": "Síndrome diarreico en terneros <30 días causado por Rotavirus, Coronavirus, E. coli K99 o Cryptosporidium parvum.",
    },
    {
        "name": "Pododermatitis Interdigital (Pedera / Gabarro)",
        "symptoms": "Cojera agudísima, inflamación simétrica del espacio interdigital, mal olor fétido penetrante y necrosis de la piel de la pezuña.",
        "details": "Bacteriana sinérgica (Dichelobacter nodosus y Fusobacterium necrophorum). Favorecida por barriales y humedad en potreros.",
    },
    {
        "name": "Leucosis Enzootica Bovina (LEB)",
        "symptoms": "Linfosarcomas tumores en ganglios linfáticos superficiales, abomaso, corazón o útero; pérdida de peso y exoftalmia (ojos brotados).",
        "details": "Viral (Deltaretrovirus / BLV). Transmisión iatrogénica por reutilización de agujas, guantes de palpación o descastes sin desinfección.",
    },
    {
        "name": "Queratoconjuntivitis Infecciosa Bovina",
        "symptoms": "Lagrimeo abundante (epífora), fotofobia (cierre del ojo al sol), opacidad corneal ('nube blanca') que puede ulcerarse y perforarse.",
        "details": "Bacteriana (Moraxella bovis). Propagada por moscas (Musca autumnalis) y polvo durante épocas de verano seco.",
    },
    {
        "name": "Metritis y Endometritis Postparto",
        "symptoms": "Secreción uterina purulenta o loquial fétida por la vulva, fiebre postparto, atraso en involución uterina y anestro prolongado.",
        "details": "Infección bacteriana secundaria a partos distócicos, retención de placenta o manipulación obstétrica sin asepsia.",
    },
    {
        "name": "Cisticercosis Bovina",
        "symptoms": "Generalmente asintomática en el animal vivo. En canal se observan quistes (Cysticercus bovis) en músculo masetero, corazón y lengua.",
        "details": "Fase larval de Taenia saginata (tenia humana). Causa de decomiso en plantas de beneficio. Zoonosis transmitida por fecalismo humano.",
    },
    {
        "name": "Fasciolasis Hepática (Alicuya / Papera)",
        "symptoms": "Anemia, emaciación, pérdida de condición corporal, edema submandibular ('papera') y muerte por falla hepática.",
        "details": "Parasitaria por tremátodo (Fasciola hepatica). Transmitida por caracoles de agua dulce (Lymnaea) en zonas húmedas o encharcadas.",
    },
    {
        "name": "Hipocalcemia (Fiebre de Leche)",
        "symptoms": "Vaca caída en S postparto, incapacidad para levantarse, hipotermia (orejas frías), constipación y paresia muscular progresiva.",
        "details": "Trastorno metabólico agudo por déficit severo de calcio sanguíneo al inicio de la lactancia en vacas de alta producción.",
    },
    {
        "name": "Timpanismo Ruminal (Empaste)",
        "symptoms": "Distensión marcada y rápida del ijar izquierdo, malestar agudo, salivación, dificultad para respirar y colapso circulatorio.",
        "details": "Acumulación excesiva de gas libre o espuma en el rumen por consumo repentino de leguminosas tiernas o bloqueo esofágico.",
    },
]
