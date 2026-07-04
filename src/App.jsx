import { useState, useMemo, useEffect } from "react";

/* ============================================================
   CLÔTURE & CADASTRE — Saint-Rémy-de-Provence · v2
   + Parcelles contiguës (détection auto des limites mitoyennes)
   + Guide de pose et liste de matériel chiffrée par type
   Données : API Carto (IGN) / PCI DGFiP · PLU déc. 2025
   ============================================================ */

const INK = "#20303A";
const PAPER = "#EDF0E8";
const CARD = "#FFFFFF";
const BLEU = "#2C5F8A";
const BLEU_PALE = "#E3ECF4";
const GARRIGUE = "#5F7A34";
const OCRE = "#B4691E";
const OCRE_PALE = "#F6E8D8";
const ROUGE = "#A63A2E";
const ROUGE_PALE = "#F5E1DD";
const GRIS = "#8A968C";
const FILLS = ["#2C5F8A", "#5F7A34", "#B4691E", "#7A4E8A", "#2E8A85", "#A63A2E"];

const ZONES = [
  { id: "UA", label: "UA — centre ancien" },
  { id: "UB", label: "UB — faubourgs" },
  { id: "UC", label: "UC — équipements / collectif" },
  { id: "UD", label: "UD — résidentiel (UDa, UDb)" },
  { id: "UE", label: "UE — économique" },
  { id: "AU", label: "1AUh / 1AUe / 2AU — à urbaniser" },
  { id: "A", label: "A — agricole (à vérifier en mairie)" },
  { id: "N", label: "N — naturelle (à vérifier en mairie)" },
];

const CLOTURES = [
  { id: "grillage", nom: "Grillage souple sur piquets", unit: "ml", min: 15, max: 35, hMax: 2.0, murPlein: false,
    desc: "Le plus économique. Idéal grands linéaires, zones A/N, fond de parcelle." },
  { id: "rigide", nom: "Panneaux rigides soudés", unit: "ml", min: 35, max: 70, hMax: 2.0, murPlein: false,
    desc: "Bon rapport solidité/prix, pose rapide, occultable par lamelles." },
  { id: "ganivelle", nom: "Ganivelle châtaignier", unit: "ml", min: 25, max: 45, hMax: 1.5, murPlein: false,
    desc: "Esprit provençal et naturel, parfaite près des canaux (ajourée)." },
  { id: "bahut", nom: "Mur bahut 0,80 m + grille ou grillage", unit: "ml", min: 150, max: 300, hMax: 1.8, murPlein: false,
    desc: "La solution type du PLU en bordure de voie : bahut ≤ 0,80 m, ensemble ≤ 1,80 m." },
  { id: "claustra", nom: "Claustra / palissade bois", unit: "ml", min: 80, max: 160, hMax: 1.8, murPlein: true,
    desc: "Occultant chaleureux. Considéré comme plein : proscrit près des cours d'eau." },
  { id: "gabion", nom: "Gabions pierre", unit: "ml", min: 200, max: 420, hMax: 1.8, murPlein: true,
    desc: "Très minéral et durable, mais plein et coûteux." },
  { id: "mur", nom: "Mur plein maçonné enduit", unit: "m2", min: 250, max: 450, hMax: 1.8, murPlein: true,
    desc: "Enduit gratté/frotassé des deux côtés (PLU). Proscrit en zone inondable / bord de cours d'eau." },
];

/* ============ GUIDES DE POSE & MATÉRIEL ============
   Chaque fonction reçoit ml (linéaire), m2 (surface), h (hauteur)
   et retourne étapes, matériel calculé et outillage.        */
const ceil = Math.ceil;
const GUIDES = {
  grillage: (ml, m2, h) => {
    const piquets = ceil(ml / 2.5) + 1;
    const sections = Math.max(1, ceil(ml / 25));
    return {
      etapes: [
        "Tracer la ligne au cordeau entre des piquets provisoires, en respectant les reculs (bornage, 4 m des canaux).",
        "Planter ou sceller les piquets en T tous les 2,50 m : trous de 30 cm (tarière), béton, contrôle vertical au niveau.",
        "Poser les jambes de force à chaque extrémité, angle et tous les 25 m — ce sont elles qui encaissent la tension.",
        "Tendre 3 rangs de fil (bas, milieu, haut) avec les tendeurs : le fil doit « chanter » quand on le pince.",
        "Dérouler le grillage à la verticale, l'accrocher au fil haut, puis l'agrafer aux 3 fils tous les 50 cm.",
        "Tendre le rouleau à la barre de tension avant de fixer la fin de section, puis raccorder le rouleau suivant.",
      ],
      materiel: [
        ["Rouleau grillage 25 m, h " + h.toLocaleString("fr-FR") + " m", ml + " ml ÷ 25", ceil(ml / 25), "rouleaux"],
        ["Piquet T hauteur " + (h + 0.5).toLocaleString("fr-FR") + " m", ml + " ÷ 2,5 m + 1", piquets, "piquets"],
        ["Jambe de force", "angles + 2 / 25 ml", sections * 2 + 2, "u"],
        ["Fil de tension galva ø2,7 (3 rangs)", "3 × " + ml + " ml", ceil((ml * 3) / 100), "rlx 100 m"],
        ["Tendeur n°3", "3 / section de 25 m", sections * 3, "u"],
        ["Barre de tension", "1 / rouleau", ceil(ml / 25), "u"],
        ["Agrafes / clips inox", "1 sachet / 25 ml", sections, "sachets"],
        ["Béton prêt à l'emploi 25 kg", "1 sac / piquet", piquets, "sacs"],
      ],
      outils: "Cordeau, tarière ou bêche, massette, niveau à bulle, pince à tendre (« monseigneur »), pince agrafeuse, gants.",
    };
  },
  rigide: (ml, m2, h) => {
    const panneaux = ceil(ml / 2.5);
    const poteaux = panneaux + 1;
    return {
      etapes: [
        "Tracer au cordeau et marquer l'emplacement des poteaux tous les 2,50 m (entraxe exact du panneau + jeu 1 cm).",
        "Creuser des trous de 30 × 30 × 40 cm ; 5 cm de gravier au fond pour le drainage.",
        "Sceller le 1er poteau au béton, aligner et caler d'aplomb ; vérifier la hauteur avec un cordeau de niveau.",
        "Clipser le 1er panneau, présenter le poteau suivant dessus, puis sceller : on avance « poteau-panneau-poteau ».",
        "Sur terrain en pente, poser en redans (escalier) : jamais de panneau incliné.",
        "Laisser sécher 48 h avant de forcer sur la clôture ; resserrer tous les clips.",
      ],
      materiel: [
        ["Panneau rigide L 2,50 m × h " + h.toLocaleString("fr-FR") + " m", ml + " ml ÷ 2,5", panneaux, "panneaux"],
        ["Poteau à clips h " + (h + 0.5).toLocaleString("fr-FR") + " m", "panneaux + 1", poteaux, "poteaux"],
        ["Clips / colliers de fixation", "4 / poteau", poteaux * 4, "u"],
        ["Béton prêt à l'emploi 25 kg", "1,5 sac / poteau", ceil(poteaux * 1.5), "sacs"],
        ["Gravier drainage", "≈ 5 kg / trou", ceil((poteaux * 5) / 25), "sacs 25 kg"],
      ],
      outils: "Cordeau, bêche ou tarière, niveau, maillet caoutchouc, clé de serrage des clips, seau + auge à béton.",
    };
  },
  ganivelle: (ml, m2, h) => {
    const piquets = ceil(ml / 2) + 1;
    return {
      etapes: [
        "Tracer la ligne ; en bord de canal, reporter le recul de 4 m depuis la crête avant tout.",
        "Planter les piquets châtaignier tous les 2 m : appointer, enfoncer 50 cm à la masse (pas de béton nécessaire).",
        "Tendre 2 fils de fer galvanisé (haut et bas) entre les piquets.",
        "Dérouler la ganivelle et l'agrafer aux fils avec les crampillons, échalas bien verticaux.",
        "Ligaturer les jonctions de rouleaux au fil recuit.",
      ],
      materiel: [
        ["Rouleau ganivelle 10 m, h " + h.toLocaleString("fr-FR") + " m", ml + " ml ÷ 10", ceil(ml / 10), "rouleaux"],
        ["Piquet châtaignier ø8, h " + (h + 0.5).toLocaleString("fr-FR") + " m", ml + " ÷ 2 m + 1", piquets, "piquets"],
        ["Fil galvanisé ø2,7 (2 rangs)", "2 × " + ml + " ml", ceil((ml * 2) / 100), "rlx 100 m"],
        ["Crampillons (cavaliers)", "1 kg / 50 ml", ceil(ml / 50), "kg"],
      ],
      outils: "Masse, hachette (appointage), tenailles, pince universelle, gants épais.",
    };
  },
  bahut: (ml, m2, h) => {
    const hGrille = Math.max(0, h - 0.8);
    return {
      etapes: [
        "Déclaration préalable acceptée en main : implanter au cordeau, puis creuser une fouille de 30 × 30 cm.",
        "Couler la semelle en béton armé (ferraillage semelle filante 15 × 15) et laisser sécher 72 h.",
        "Monter 4 rangs de parpaings de 20 (h 0,80 m) au mortier, joints croisés, poteaux raidisseurs tous les 3 m.",
        "Couler le chaînage d'arase, sceller les platines des grilles dans le frais ou au scellement chimique.",
        "Enduire les DEUX faces (gratté ou frotassé fin — exigence du PLU) et poser les couvertines.",
        "Fixer les grilles/grillage (h " + hGrille.toLocaleString("fr-FR") + " m max pour rester ≤ 1,80 m au total).",
      ],
      materiel: [
        ["Béton semelle (0,30 × 0,30 m)", ml + " × 0,09 m³", Math.round(ml * 0.09 * 10) / 10, "m³"],
        ["Ferraillage semelle filante", "1 × " + ml + " ml", ml, "ml"],
        ["Parpaing 20 × 20 × 50", "10 / m² × " + Math.round(ml * 0.8) + " m²", ceil(ml * 8), "u"],
        ["Mortier de montage", "≈ 1 sac 35 kg / m²", ceil(ml * 0.8), "sacs"],
        ["Enduit 2 faces", "2 × " + Math.round(ml * 0.8) + " m²", Math.round(ml * 1.6), "m²"],
        ["Couvertine", "1 × " + ml + " ml", ml, "ml"],
        ["Grille / panneau h " + hGrille.toLocaleString("fr-FR") + " m + platines", ml + " ÷ 2 m", ceil(ml / 2), "éléments"],
      ],
      outils: "Bétonnière, truelle, taloche, niveau, cordeau, fouille (mini-pelle conseillée au-delà de 20 ml), perforateur + scellement chimique.",
    };
  },
  claustra: (ml, m2, h) => {
    const poteaux = ceil(ml / 1.9) + 1;
    return {
      etapes: [
        "Tracer et marquer les poteaux tous les 1,90 m (largeur panneau 1,80 m + jeu).",
        "Sceller les poteaux 9 × 9 au béton (trous 40 cm) ou sur platines si dalle existante.",
        "Glisser ou visser les panneaux entre poteaux avec équerres inox, 5 cm au-dessus du sol (éviter l'humidité).",
        "Contrôler l'aplomb à chaque panneau, poser les chapeaux de poteaux.",
        "Appliquer 2 couches de lasure ou saturateur sur toutes les faces.",
      ],
      materiel: [
        ["Poteau bois 9 × 9, h " + (h + 0.7).toLocaleString("fr-FR") + " m", ml + " ÷ 1,9 m + 1", poteaux, "poteaux"],
        ["Panneau claustra 1,80 × " + h.toLocaleString("fr-FR") + " m", ml + " ÷ 1,9", ceil(ml / 1.9), "panneaux"],
        ["Béton prêt à l'emploi 25 kg", "2 sacs / poteau", poteaux * 2, "sacs"],
        ["Équerres + visserie inox A2", "4 équerres / panneau", ceil(ml / 1.9) * 4, "u"],
        ["Lasure / saturateur", "2 faces : " + Math.round(m2 * 2) + " m² ÷ 10", ceil((m2 * 2) / 10), "litres"],
      ],
      outils: "Tarière, niveau, visseuse, scie (recoupes), pinceau large, serre-joints.",
    };
  },
  gabion: (ml, m2, h) => {
    const vol = ml * 0.3 * h;
    return {
      etapes: [
        "Décaisser sur 20 cm, poser un géotextile et compacter un lit de grave 0/31,5 parfaitement plan.",
        "Assembler les cages (spirales ou agrafes) et les aligner au cordeau, ligaturées entre elles.",
        "Remplir à la main les faces vues avec les plus belles pierres (calcaire local), le cœur à la pelle.",
        "Poser les tirants intérieurs tous les 30 cm de hauteur pour éviter le ventre.",
        "Fermer les couvercles et ligaturer ; vérifier l'aplomb général.",
      ],
      materiel: [
        ["Cage gabion 1 × 0,3 × " + h.toLocaleString("fr-FR") + " m", "1 / ml", ceil(ml), "cages"],
        ["Pierre calibre 80-150 mm", Math.round(vol * 10) / 10 + " m³ × 1,6 t", Math.round(vol * 1.6 * 10) / 10, "tonnes"],
        ["Géotextile", ml + " ml × 0,6 m", Math.round(ml * 0.6), "m²"],
        ["Grave compactée 0/31,5", ml + " × 0,08 m³", Math.round(ml * 0.08 * 10) / 10, "m³"],
        ["Tirants + spirales de liaison", "fournis ou 4 / cage", ceil(ml) * 4, "u"],
      ],
      outils: "Plaque vibrante (location), pince à ligaturer, gants anti-coupure, cordeau, niveau. Prévoir la livraison des pierres en big-bags.",
    };
  },
  mur: (ml, m2, h) => {
    return {
      etapes: [
        "Déclaration préalable acceptée : fouille de 40 × 30 cm hors gel, fond propre et de niveau.",
        "Couler la semelle armée (2 filants 15 × 15 superposés au-delà de 1,50 m de haut) ; séchage 72 h.",
        "Monter les parpaings au mortier, joints croisés, poteaux raidisseurs coulés tous les 3 m et à chaque angle.",
        "Couler le chaînage horizontal d'arase (indispensable au mistral).",
        "Enduire les DEUX faces en gratté ou frotassé fin (exigence PLU), teinte proche des façades locales.",
        "Poser les couvertines avec goutte d'eau des deux côtés.",
      ],
      materiel: [
        ["Béton semelle (0,40 × 0,30 m)", ml + " × 0,12 m³", Math.round(ml * 0.12 * 10) / 10, "m³"],
        ["Ferraillage (semelle + chaînage)", "2 × " + ml + " ml", ml * 2, "ml"],
        ["Parpaing 20 × 20 × 50", "10 / m² × " + Math.round(m2) + " m²", ceil(m2 * 10), "u"],
        ["Mortier de montage 35 kg", "≈ 1 sac / m²", ceil(m2), "sacs"],
        ["Enduit monocouche 2 faces", "2 × " + Math.round(m2) + " m²", Math.round(m2 * 2), "m²"],
        ["Couvertine", "1 × " + ml + " ml", ml, "ml"],
      ],
      outils: "Bétonnière, règle de maçon 2 m, niveau, fil à plomb, truelle + taloche, machine à projeter l'enduit (location) au-delà de 30 m².",
    };
  },
};

/* ---------- géométrie ---------- */
const R = 6371008.8;
function projeter(ring, ref) {
  const cos = Math.cos((ref.lat * Math.PI) / 180);
  return ring.map(([lon, lat]) => [
    ((lon - ref.lon) * Math.PI / 180) * R * cos,
    ((lat - ref.lat) * Math.PI / 180) * R,
  ]);
}
function segLengths(xy) {
  const out = [];
  for (let i = 0; i < xy.length - 1; i++)
    out.push(Math.hypot(xy[i + 1][0] - xy[i][0], xy[i + 1][1] - xy[i][1]));
  return out;
}
function distPointSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function fmt(n, d = 1) {
  return n.toLocaleString("fr-FR", { maximumFractionDigits: d, minimumFractionDigits: 0 });
}
function euro(n) {
  return n.toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
}

/* ---------- SVG multi-parcelles ---------- */
function PlanSVG({ parcelles, exclus, mitoyens, onToggle }) {
  const W = 460, H = 360, PAD = 34;
  const all = parcelles.flatMap((p) => p.xy);
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.min((W - 2 * PAD) / Math.max(maxX - minX, 1), (H - 2 * PAD) / Math.max(maxY - minY, 1));
  const T = ([x, y]) => [
    PAD + (x - minX) * scale + (W - 2 * PAD - (maxX - minX) * scale) / 2,
    H - PAD - (y - minY) * scale - (H - 2 * PAD - (maxY - minY) * scale) / 2,
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ background: "#F6F8F3", borderRadius: 12, border: `1px solid ${GRIS}44` }}>
      <defs>
        <pattern id="quad" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M20 0H0V20" fill="none" stroke={BLEU} strokeOpacity="0.08" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#quad)" />
      {parcelles.map((p, pi) => {
        const pts = p.xy.map(T);
        const lens = segLengths(p.xy);
        const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length;
        const cy = pts.reduce((s, q) => s + q[1], 0) / pts.length;
        const col = FILLS[pi % FILLS.length];
        return (
          <g key={pi}>
            <polygon points={pts.map((q) => q.join(",")).join(" ")} fill={col} fillOpacity="0.07" />
            {pts.slice(0, -1).map((a, i) => {
              const b = pts[i + 1];
              const k = pi + "-" + i;
              const off = exclus.has(k);
              const mit = mitoyens.has(k);
              const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
              return (
                <g key={i} onClick={() => onToggle(k)} style={{ cursor: "pointer" }}>
                  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="transparent" strokeWidth="16" />
                  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]}
                    stroke={off ? (mit ? OCRE : GRIS) : col} strokeWidth={off ? 2 : 4}
                    strokeDasharray={off ? "6 6" : "none"} strokeLinecap="round" />
                  {lens[i] > 5 && !mit && (
                    <g>
                      <rect x={mx - 24} y={my - 11} width="48" height="16" rx="8"
                        fill={off ? "#fff" : col} stroke={off ? GRIS : "none"} strokeWidth="1" />
                      <text x={mx} y={my + 1} textAnchor="middle" fontSize="10" fontWeight="700"
                        fill={off ? GRIS : "#fff"} style={{ fontFamily: "ui-monospace, monospace" }}>
                        {fmt(lens[i])} m
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
            <text x={cx} y={cy} textAnchor="middle" fontSize="11" fontWeight="800" fill={col}
              style={{ fontFamily: "ui-monospace, monospace" }}>{p.court}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---------- application ---------- */
export default function App() {
  const [insee, setInsee] = useState("13100");
  const [section, setSection] = useState("");
  const [numero, setNumero] = useState("");
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState("");
  const [brut, setBrut] = useState([]); // [{ref, court, ring, contenance}]
  const [exclus, setExclus] = useState(new Set());
  const [modeManuel, setModeManuel] = useState(false);
  const [cotes, setCotes] = useState([{ id: 1, val: "" }]);

  const [zone, setZone] = useState("UD");
  const [hauteur, setHauteur] = useState(1.6);
  const [bordVoie, setBordVoie] = useState(true);
  const [bordEau, setBordEau] = useState(false);
  const [angleChemins, setAngleChemins] = useState(false);
  const [ouvertures, setOuvertures] = useState(4);
  const [choix, setChoix] = useState("rigide");
  const [showML, setShowML] = useState(false);
  const [showPose, setShowPose] = useState(true);
  const [copie, setCopie] = useState(false);

  function copierListe() {
    const lignes = [
      "LISTE DE COURSES — " + type.nom,
      "Linéaire : " + fmt(ml) + " ml · hauteur " + hauteur.toLocaleString("fr-FR") + " m",
      "",
      ...guide.materiel.map((m) => "[ ] " + m[0] + " : " + fmt(m[2]) + " " + m[3] + "  (" + m[1] + ")"),
      "",
      "Outillage : " + guide.outils,
      "Prévoir 5-10 % de marge. Estimation " + euro(coutMin) + " – " + euro(coutMax) + ".",
    ].join("\n");
    try {
      navigator.clipboard.writeText(lignes).then(() => {
        setCopie(true);
        setTimeout(() => setCopie(false), 2000);
      });
    } catch (e) { /* presse-papiers indisponible : silencieux */ }
  }

  async function ajouterParcelle() {
    setErreur(""); setLoading(true);
    try {
      const sec = section.trim().toUpperCase().padStart(2, "0");
      const num = numero.trim().padStart(4, "0");
      const ref = `${insee.trim()} ${sec} ${num}`;
      if (brut.some((p) => p.ref === ref)) { setErreur("Cette parcelle est déjà sur le plan."); setLoading(false); return; }
      const url = `https://apicarto.ign.fr/api/cadastre/parcelle?code_insee=${insee.trim()}&section=${sec}&numero=${num}`;
      const r = await fetch(url);
      if (!r.ok) throw new Error("Réponse " + r.status);
      const geo = await r.json();
      if (!geo.features || geo.features.length === 0) {
        setErreur("Parcelle introuvable. Vérifie la section (ex. AB, ou D → 0D) et le numéro sur cadastre.gouv.fr.");
      } else {
        const f = geo.features[0];
        const ring = f.geometry.type === "MultiPolygon" ? f.geometry.coordinates[0][0] : f.geometry.coordinates[0];
        setBrut((prev) => [...prev, { ref, court: sec + " " + parseInt(num, 10), ring, contenance: f.properties?.contenance ?? null }]);
        setSection(""); setNumero("");
      }
    } catch (e) {
      setErreur("Impossible de joindre l'API Carto (réseau ou service indisponible). Utilise la saisie manuelle : mesure chaque côté avec l'outil règle de cadastre.gouv.fr.");
      setModeManuel(true);
    } finally { setLoading(false); }
  }
  function retirerParcelle(ref) {
    setBrut((prev) => prev.filter((p) => p.ref !== ref));
    setExclus(new Set()); // on repart proprement, les mitoyens seront re-détectés
  }

  // Projection commune : toutes les parcelles partagent la même origine
  const parcelles = useMemo(() => {
    if (brut.length === 0) return [];
    const ref = { lon: brut[0].ring[0][0], lat: brut[0].ring[0][1] };
    return brut.map((p) => ({ ...p, xy: projeter(p.ring, ref) }));
  }, [brut]);

  // Détection des limites mitoyennes : le milieu d'un côté repose (±15 cm)
  // sur un côté d'une AUTRE parcelle → limite commune, exclue d'office.
  const mitoyens = useMemo(() => {
    const s = new Set();
    for (let a = 0; a < parcelles.length; a++) {
      const A = parcelles[a].xy;
      for (let i = 0; i < A.length - 1; i++) {
        const mid = [(A[i][0] + A[i + 1][0]) / 2, (A[i][1] + A[i + 1][1]) / 2];
        for (let b = 0; b < parcelles.length; b++) {
          if (a === b) continue;
          const B = parcelles[b].xy;
          for (let j = 0; j < B.length - 1; j++) {
            if (distPointSeg(mid, B[j], B[j + 1]) < 0.15) { s.add(a + "-" + i); }
          }
        }
      }
    }
    return s;
  }, [parcelles]);
  useEffect(() => { setExclus((prev) => new Set([...prev, ...mitoyens])); }, [mitoyens]);

  const toggle = (k) => setExclus((prev) => { const s = new Set(prev); s.has(k) ? s.delete(k) : s.add(k); return s; });

  const { perimetreTotal, lineaireRetenu, surfaceCumul } = useMemo(() => {
    if (modeManuel || parcelles.length === 0) {
      const t = cotes.reduce((s, c) => s + (parseFloat(c.val) || 0), 0);
      return { perimetreTotal: t, lineaireRetenu: t, surfaceCumul: null };
    }
    let tot = 0, ret = 0, surf = 0;
    parcelles.forEach((p, pi) => {
      if (p.contenance) surf += p.contenance;
      segLengths(p.xy).forEach((l, i) => {
        tot += l;
        if (!exclus.has(pi + "-" + i)) ret += l;
      });
    });
    return { perimetreTotal: tot, lineaireRetenu: ret, surfaceCumul: surf || null };
  }, [modeManuel, parcelles, exclus, cotes]);

  const ml = Math.max(0, lineaireRetenu - (parseFloat(ouvertures) || 0));
  const m2 = ml * hauteur;
  const type = CLOTURES.find((c) => c.id === choix);
  const qte = type.unit === "m2" ? m2 : ml;
  const coutMin = qte * type.min, coutMax = qte * type.max;
  const guide = GUIDES[choix](Math.round(ml * 10) / 10, m2, hauteur);

  /* ---- vérification PLU ---- */
  const alertes = [];
  const zoneU = !["A", "N"].includes(zone);
  if (zoneU && hauteur > 1.8) alertes.push({ n: "stop", t: "Hauteur > 1,80 m : non conforme. Le PLU limite les clôtures à 1,80 m de hauteur totale dans toutes les zones U et AU." });
  if (!zoneU) alertes.push({ n: "info", t: "Zones A et N : la limite de 1,80 m s'applique aux zones U/AU ; vérifie la règle exacte de ta zone auprès du service urbanisme (04 90 92 08 10)." });
  if (hauteur > type.hMax) alertes.push({ n: "warn", t: `Ce produit se pose rarement au-delà de ${type.hMax.toLocaleString("fr-FR")} m — vérifie la gamme du fabricant.` });
  if (bordEau && type.murPlein) alertes.push({ n: "stop", t: "Murs pleins proscrits en bordure de cours d'eau et en zone inondable : choisis une clôture ajourée ou une haie végétale." });
  if (bordEau) alertes.push({ n: "warn", t: "Recul obligatoire : 4 m depuis la crête des canaux et gaudres, 1 m depuis l'axe des fossés et filioles. Le linéaire réel peut donc différer de la limite cadastrale." });
  if (bordVoie && zone === "UA") alertes.push({ n: "info", t: "Zone UA (centre ancien) : sur rue, mur en maçonnerie pleine enduite (ou ajourée) assurant la continuité architecturale, 1,80 m max." });
  else if (bordVoie) alertes.push({ n: "info", t: "En bordure de voie : soit mur bahut ≤ 0,80 m surmonté d'une grille/grillage (1,80 m total max), soit mur plein. Enduit gratté ou frotassé des deux côtés obligatoire pour les murs." });
  if (bordVoie) alertes.push({ n: "info", t: "Portail : recul d'au moins 5 m depuis l'alignement, avec pans coupés (entrée charretière 5 m × 4 m)." });
  if (angleChemins) alertes.push({ n: "warn", t: "Angle de deux chemins : pan coupé de 5 m de côté obligatoire, haies taillées pour préserver la visibilité." });
  const conforme = !alertes.some((a) => a.n === "stop");
  const badge = (n) => (n === "stop" ? { bg: ROUGE_PALE, fg: ROUGE, ic: "✕" } : n === "warn" ? { bg: OCRE_PALE, fg: OCRE, ic: "!" } : { bg: BLEU_PALE, fg: BLEU, ic: "i" });

  return (
    <>
    {/* La feuille PDF n'existe qu'à l'impression ; l'app disparaît. */}
    <style>{`
      .feuille { display: none; }
      @media print {
        .ecran { display: none !important; }
        .feuille { display: block !important; color: #111; font-family: Georgia, serif; }
        @page { margin: 14mm; }
        .feuille table { page-break-inside: avoid; }
      }
    `}</style>
    <div className="ecran" style={{ background: PAPER, minHeight: "100vh", color: INK, fontFamily: "'Avenir Next','Segoe UI',system-ui,sans-serif" }}>
      <header className="px-6 pt-8 pb-6" style={{ borderBottom: `3px double ${INK}` }}>
        <div className="max-w-5xl mx-auto">
          <div className="flex items-baseline gap-3 flex-wrap">
            <span style={{ fontFamily: "Georgia,serif", fontSize: 13, letterSpacing: "0.22em", textTransform: "uppercase", color: BLEU, fontWeight: 700 }}>
              Feuille de métré n° 2
            </span>
            <span style={{ fontSize: 12, color: GRIS }}>Saint-Rémy-de-Provence (13100) · PLU déc. 2025 · multi-parcelles</span>
          </div>
          <h1 style={{ fontFamily: "Georgia,'Times New Roman',serif", fontSize: "clamp(28px,4vw,44px)", lineHeight: 1.05, margin: "10px 0 6px", fontWeight: 700 }}>
            Clôturer mes parcelles,<br />du plan cadastral au chantier.
          </h1>
          <p style={{ maxWidth: 680, fontSize: 15, color: "#45525A" }}>
            Ajoute une ou plusieurs parcelles contiguës : les limites mitoyennes entre elles sont détectées et
            retirées du métré automatiquement. Puis choisis ta clôture pour obtenir le chiffrage, le guide de
            pose et la liste de matériel calculée au piquet près.
          </p>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 grid gap-6 lg:grid-cols-5">
        <section className="lg:col-span-3 grid gap-5">
          {/* ---- parcelles ---- */}
          <div className="rounded-2xl p-5" style={{ background: CARD, border: `1px solid ${GRIS}55` }}>
            <h2 style={{ fontFamily: "Georgia,serif", fontSize: 20, fontWeight: 700 }}>① Les parcelles</h2>
            <p className="mt-1" style={{ fontSize: 13, color: "#5A6670" }}>
              Références lisibles sur <b>cadastre.gouv.fr</b>. Ajoute-les une par une : le plan les assemble.
            </p>
            <div className="flex flex-wrap gap-2 mt-4 items-end">
              <label className="grid gap-1" style={{ fontSize: 12, fontWeight: 700 }}>
                Code INSEE
                <input value={insee} onChange={(e) => setInsee(e.target.value)} className="rounded-lg px-3 py-2 w-24"
                  style={{ border: `1.5px solid ${GRIS}`, background: "#FAFBF7" }} />
              </label>
              <label className="grid gap-1" style={{ fontSize: 12, fontWeight: 700 }}>
                Section
                <input value={section} onChange={(e) => setSection(e.target.value)} placeholder="AK" className="rounded-lg px-3 py-2 w-20"
                  style={{ border: `1.5px solid ${GRIS}`, background: "#FAFBF7" }} />
              </label>
              <label className="grid gap-1" style={{ fontSize: 12, fontWeight: 700 }}>
                N° parcelle
                <input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="127" className="rounded-lg px-3 py-2 w-24"
                  style={{ border: `1.5px solid ${GRIS}`, background: "#FAFBF7" }} />
              </label>
              <button onClick={ajouterParcelle} disabled={loading || !section || !numero}
                className="rounded-lg px-5 py-2 font-bold"
                style={{ background: loading ? GRIS : BLEU, color: "#fff", opacity: !section || !numero ? 0.5 : 1 }}>
                {loading ? "Recherche…" : brut.length === 0 ? "Trouver la parcelle" : "+ Ajouter"}
              </button>
            </div>
            {erreur && <div className="mt-3 rounded-lg px-4 py-3" style={{ background: OCRE_PALE, color: OCRE, fontSize: 13 }}>{erreur}</div>}

            {brut.length > 0 && !modeManuel && (
              <div className="mt-4">
                <div className="flex flex-wrap gap-2 mb-3">
                  {brut.map((p, i) => (
                    <span key={p.ref} className="flex items-center gap-2 rounded-full px-3 py-1"
                      style={{ background: FILLS[i % FILLS.length] + "18", border: `1.5px solid ${FILLS[i % FILLS.length]}`, fontSize: 12.5, fontWeight: 700, color: FILLS[i % FILLS.length] }}>
                      {p.court}{p.contenance ? ` · ${fmt(p.contenance, 0)} m²` : ""}
                      <button onClick={() => retirerParcelle(p.ref)} style={{ fontWeight: 800 }}>✕</button>
                    </span>
                  ))}
                </div>
                <PlanSVG parcelles={parcelles} exclus={exclus} mitoyens={mitoyens} onToggle={toggle} />
                <div className="flex gap-4 mt-2 flex-wrap" style={{ fontSize: 12 }}>
                  <span><span style={{ color: BLEU, fontWeight: 800 }}>━</span> à clôturer (clic pour exclure)</span>
                  <span><span style={{ color: GRIS, fontWeight: 800 }}>╌</span> exclu</span>
                  <span><span style={{ color: OCRE, fontWeight: 800 }}>╌</span> limite mitoyenne détectée</span>
                </div>
                {mitoyens.size > 0 && (
                  <div className="mt-2 rounded-lg px-3 py-2" style={{ background: BLEU_PALE, fontSize: 12.5, color: "#3A464E" }}>
                    🧩 {mitoyens.size} côté(s) mitoyen(s) entre tes parcelles : retirés du métré automatiquement
                    (pas de clôture au milieu de ta propriété !). Clique dessus pour les réintégrer si besoin.
                  </div>
                )}
              </div>
            )}

            <button onClick={() => setModeManuel(!modeManuel)} className="mt-4 underline" style={{ fontSize: 13, color: BLEU }}>
              {modeManuel ? "← Revenir à la recherche cadastrale" : "Ou saisir les cotes à la main"}
            </button>
            {modeManuel && (
              <div className="mt-3 grid gap-2">
                {cotes.map((c, i) => (
                  <div key={c.id} className="flex gap-2 items-center">
                    <span style={{ fontSize: 13, width: 60 }}>Côté {i + 1}</span>
                    <input type="number" min="0" value={c.val} placeholder="longueur en m"
                      onChange={(e) => setCotes(cotes.map((x) => (x.id === c.id ? { ...x, val: e.target.value } : x)))}
                      className="rounded-lg px-3 py-2 w-40" style={{ border: `1.5px solid ${GRIS}`, background: "#FAFBF7" }} />
                    <button onClick={() => setCotes(cotes.filter((x) => x.id !== c.id))} style={{ color: ROUGE, fontWeight: 700 }}>✕</button>
                  </div>
                ))}
                <button onClick={() => setCotes([...cotes, { id: Date.now(), val: "" }])}
                  className="rounded-lg px-4 py-2 w-fit font-bold" style={{ border: `1.5px dashed ${BLEU}`, color: BLEU, fontSize: 13 }}>
                  + Ajouter un côté
                </button>
              </div>
            )}
          </div>

          {/* ---- PLU ---- */}
          <div className="rounded-2xl p-5" style={{ background: CARD, border: `1px solid ${GRIS}55` }}>
            <h2 style={{ fontFamily: "Georgia,serif", fontSize: 20, fontWeight: 700 }}>② Le contexte PLU</h2>
            <div className="grid gap-3 mt-4 sm:grid-cols-2">
              <label className="grid gap-1" style={{ fontSize: 12, fontWeight: 700 }}>
                Zone du PLU (plan de zonage déc. 2025)
                <select value={zone} onChange={(e) => setZone(e.target.value)} className="rounded-lg px-3 py-2"
                  style={{ border: `1.5px solid ${GRIS}`, background: "#FAFBF7" }}>
                  {ZONES.map((z) => <option key={z.id} value={z.id}>{z.label}</option>)}
                </select>
              </label>
              <label className="grid gap-1" style={{ fontSize: 12, fontWeight: 700 }}>
                Hauteur souhaitée : {hauteur.toLocaleString("fr-FR")} m
                <input type="range" min="0.8" max="2.2" step="0.1" value={hauteur}
                  onChange={(e) => setHauteur(parseFloat(e.target.value))} style={{ accentColor: hauteur > 1.8 ? ROUGE : BLEU }} />
              </label>
            </div>
            <div className="flex flex-wrap gap-4 mt-3" style={{ fontSize: 13 }}>
              <label className="flex items-center gap-2"><input type="checkbox" checked={bordVoie} onChange={(e) => setBordVoie(e.target.checked)} style={{ accentColor: BLEU }} /> Un côté longe une voie</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={bordEau} onChange={(e) => setBordEau(e.target.checked)} style={{ accentColor: BLEU }} /> Canal, gaudre, fossé ou zone inondable</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={angleChemins} onChange={(e) => setAngleChemins(e.target.checked)} style={{ accentColor: BLEU }} /> Angle de deux chemins</label>
            </div>
            <div className="grid gap-2 mt-4">
              {alertes.map((a, i) => {
                const b = badge(a.n);
                return (
                  <div key={i} className="flex gap-3 rounded-lg px-3 py-2 items-start" style={{ background: b.bg, fontSize: 13 }}>
                    <span className="rounded-full flex items-center justify-center shrink-0" style={{ background: b.fg, color: "#fff", width: 18, height: 18, fontSize: 11, fontWeight: 800, marginTop: 1 }}>{b.ic}</span>
                    <span style={{ color: "#3A464E" }}>{a.t}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ---- pose & matériel ---- */}
          <div className="rounded-2xl p-5" style={{ background: CARD, border: `1px solid ${GRIS}55` }}>
            <div className="flex justify-between items-center flex-wrap gap-2">
              <h2 style={{ fontFamily: "Georgia,serif", fontSize: 20, fontWeight: 700 }}>⑤ Pose & matériel — {type.nom}</h2>
              <button onClick={() => setShowPose(!showPose)} className="underline" style={{ fontSize: 13, color: BLEU }}>
                {showPose ? "replier" : "déplier"}
              </button>
            </div>
            {showPose && (
              <div className="mt-3 grid gap-5">
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: BLEU }}>Méthode, pas à pas</div>
                  <ol className="mt-2 grid gap-2">
                    {guide.etapes.map((e, i) => (
                      <li key={i} className="flex gap-3 items-start" style={{ fontSize: 13.5, color: "#3A464E" }}>
                        <span className="rounded-full flex items-center justify-center shrink-0"
                          style={{ background: INK, color: "#fff", width: 22, height: 22, fontSize: 12, fontWeight: 800 }}>{i + 1}</span>
                        <span>{e}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div>
                  <div className="flex justify-between items-center flex-wrap gap-2">
                    <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: BLEU }}>
                      Liste de matériel pour {fmt(ml)} ml
                    </div>
                    <button onClick={copierListe} className="rounded-lg px-3 py-1.5 font-bold"
                      style={{ border: `1.5px solid ${copie ? GARRIGUE : BLEU}`, color: copie ? GARRIGUE : BLEU, fontSize: 12 }}>
                      {copie ? "✓ Liste copiée !" : "📋 Copier la liste de courses"}
                    </button>
                  </div>
                  <div className="mt-2 rounded-xl overflow-hidden" style={{ border: `1px solid ${GRIS}44` }}>
                    <table className="w-full" style={{ fontSize: 13, borderCollapse: "collapse" }}>
                      <thead>
                        <tr style={{ background: "#F3F5EE", textAlign: "left" }}>
                          <th className="px-3 py-2">Fourniture</th>
                          <th className="px-3 py-2" style={{ color: GRIS, fontWeight: 600 }}>Calcul</th>
                          <th className="px-3 py-2 text-right">Quantité</th>
                        </tr>
                      </thead>
                      <tbody>
                        {guide.materiel.map((m, i) => (
                          <tr key={i} style={{ borderTop: `1px solid ${GRIS}33` }}>
                            <td className="px-3 py-2" style={{ fontWeight: 600 }}>{m[0]}</td>
                            <td className="px-3 py-2" style={{ fontFamily: "ui-monospace,monospace", fontSize: 12, color: GRIS }}>{m[1]}</td>
                            <td className="px-3 py-2 text-right" style={{ fontFamily: "ui-monospace,monospace", fontWeight: 800, color: BLEU }}>
                              {fmt(m[2])} {m[3]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-2" style={{ fontSize: 12, color: "#5A6670" }}>
                    🧰 <b>Outillage :</b> {guide.outils} Quantités théoriques : ajoute 5 à 10 % de marge (chutes, casse, angles).
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ---- colonne chiffrage ---- */}
        <section className="lg:col-span-2 grid gap-5 content-start">
          <div className="rounded-2xl p-5" style={{ background: INK, color: "#EDF2EE" }}>
            <h2 style={{ fontFamily: "Georgia,serif", fontSize: 20, fontWeight: 700 }}>③ Le métré</h2>
            <label className="grid gap-1 mt-3" style={{ fontSize: 12, fontWeight: 700, color: "#B9C6BD" }}>
              Ouvertures à déduire (portail, portillon) — en m
              <input type="number" min="0" step="0.5" value={ouvertures} onChange={(e) => setOuvertures(e.target.value)}
                className="rounded-lg px-3 py-2 w-32" style={{ border: "1.5px solid #46555E", background: "#2B3B45", color: "#fff" }} />
            </label>
            <div className="grid grid-cols-3 gap-2 mt-4 text-center">
              {[
                ["Périmètres cumulés", fmt(perimetreTotal) + " m"],
                ["Linéaire clôture", fmt(ml) + " ml"],
                ["Surface clôture", fmt(m2) + " m²"],
              ].map(([l, v]) => (
                <div key={l} className="rounded-xl py-3 px-1" style={{ background: "#2B3B45" }}>
                  <div style={{ fontFamily: "ui-monospace,monospace", fontSize: "clamp(14px,2vw,18px)", fontWeight: 800 }}>{v}</div>
                  <div style={{ fontSize: 10.5, color: "#9FB0A6", textTransform: "uppercase", letterSpacing: "0.08em" }}>{l}</div>
                </div>
              ))}
            </div>
            <p className="mt-3" style={{ fontSize: 12, color: "#9FB0A6" }}>
              {brut.length > 1
                ? `${brut.length} parcelles${surfaceCumul ? ` · ${fmt(surfaceCumul, 0)} m² de terrain` : ""} — les ${mitoyens.size} limite(s) mitoyenne(s) et les côtés exclus ne comptent pas.`
                : "Surface = linéaire × hauteur. Le ml sert aux devis grillage/panneaux ; les m² aux murs et enduits."}
            </p>
          </div>

          <div className="rounded-2xl p-5" style={{ background: CARD, border: `1px solid ${GRIS}55` }}>
            <h2 style={{ fontFamily: "Georgia,serif", fontSize: 20, fontWeight: 700 }}>④ La clôture</h2>
            <div className="grid gap-2 mt-3">
              {CLOTURES.map((c) => {
                const interdit = bordEau && c.murPlein;
                const actif = choix === c.id;
                return (
                  <button key={c.id} onClick={() => setChoix(c.id)} className="text-left rounded-xl px-3 py-2.5"
                    style={{ border: `2px solid ${actif ? BLEU : GRIS + "55"}`, background: actif ? BLEU_PALE : "#FAFBF7", opacity: interdit ? 0.55 : 1 }}>
                    <div className="flex justify-between gap-2 flex-wrap">
                      <span style={{ fontWeight: 700, fontSize: 14 }}>{c.nom}</span>
                      <span style={{ fontFamily: "ui-monospace,monospace", fontSize: 13, color: BLEU, fontWeight: 700 }}>
                        {c.min}–{c.max} €/{c.unit === "m2" ? "m²" : "ml"}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: "#5A6670" }}>{c.desc}{interdit ? " ⚠ Proscrit ici (mur plein près d'un cours d'eau)." : ""}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl p-5" style={{ background: conforme ? "#EFF4E6" : ROUGE_PALE, border: `2px solid ${conforme ? GARRIGUE : ROUGE}` }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: conforme ? GARRIGUE : ROUGE }}>
              {conforme ? "✓ Compatible avec le PLU (sous réserve)" : "✕ Configuration non conforme"}
            </div>
            <div className="mt-2" style={{ fontFamily: "Georgia,serif", fontSize: 30, fontWeight: 700 }}>
              {euro(coutMin)} — {euro(coutMax)}
            </div>
            <div style={{ fontSize: 13, color: "#4A564E" }}>
              {type.nom} · {fmt(qte)} {type.unit === "m2" ? "m²" : "ml"} · fourniture + pose, hors terrassement,
              portail et évacuation. Estimation indicative 2026 — demande 2 à 3 devis.
            </div>
            <div className="mt-3 rounded-lg px-3 py-2" style={{ background: "#FFFFFFAA", fontSize: 12.5, color: "#3A464E" }}>
              📋 <b>Démarche :</b> l'édification d'une clôture est soumise à <b>déclaration préalable de travaux</b> (Cerfa 13703)
              à déposer en mairie — service urbanisme : 04 90 92 08 10. Une DP par unité foncière suffit pour des parcelles contiguës.
            </div>
            <button onClick={() => window.print()} className="mt-3 w-full rounded-xl px-4 py-3 font-bold"
              style={{ background: INK, color: "#fff", fontSize: 14 }}>
              🖨️ Exporter la feuille de métré en PDF
            </button>
            <p className="mt-1" style={{ fontSize: 11.5, color: "#5A6670", textAlign: "center" }}>
              Dans la fenêtre d'impression, choisis « Enregistrer au format PDF » comme destination.
            </p>
          </div>
        </section>
      </main>

      {/* ---- mentions légales ---- */}
      <footer className="px-6 pb-10" style={{ borderTop: `3px double ${INK}` }}>
        <div className="max-w-5xl mx-auto pt-5">
          <button onClick={() => setShowML(!showML)} className="font-bold underline" style={{ color: BLEU, fontSize: 14 }}>
            {showML ? "▾" : "▸"} Mentions légales, sources & avertissement
          </button>
          {showML && (
            <div className="grid gap-3 mt-4 sm:grid-cols-2" style={{ fontSize: 12.5, color: "#45525A", lineHeight: 1.55 }}>
              <div>
                <b>Éditeur du site</b><br />
                [Nom / raison sociale de l'éditeur]<br />
                [Adresse] · [E-mail de contact]<br />
                Directeur de la publication : [Nom]<br />
                <b>Hébergeur</b> : [Nom, adresse et téléphone de l'hébergeur]
              </div>
              <div>
                <b>Sources des données</b><br />
                Contours parcellaires : Plan Cadastral Informatisé (DGFiP) diffusé via l'API Carto — IGN,
                sous Licence Ouverte Etalab 2.0. Règles d'urbanisme : règlement du PLU de
                Saint-Rémy-de-Provence en vigueur (déc. 2025), mairie-saintremydeprovence.com. Ce site n'est
                affilié ni à l'IGN, ni à la DGFiP, ni à la commune.
              </div>
              <div>
                <b>Avertissement</b><br />
                Métrés, détection des mitoyennetés, vérifications réglementaires, guides de pose, quantités de
                matériaux et prix sont fournis à titre strictement indicatif : ils ne constituent ni document
                d'arpentage, ni autorisation d'urbanisme, ni devis, ni notice technique du fabricant (à suivre
                en priorité). Les limites cadastrales ne valent pas bornage : seul un géomètre-expert peut
                fixer les limites de propriété. Avant tous travaux : déclaration préalable en mairie, DT-DICT
                sur reseaux-et-canalisations.gouv.fr pour repérer les réseaux enterrés, et port des équipements
                de protection. L'éditeur décline toute responsabilité quant à l'usage des résultats.
              </div>
              <div>
                <b>Données personnelles & cookies</b><br />
                Ce site ne collecte, ne stocke et ne transmet aucune donnée personnelle et n'utilise aucun
                cookie. Les références de parcelle saisies sont envoyées uniquement à l'API publique de l'IGN
                (apicarto.ign.fr) le temps de la requête. Pour toute question : [e-mail de contact].
                Propriété intellectuelle : contenus © [Éditeur] {new Date().getFullYear()}, sauf données
                publiques citées ci-contre.
              </div>
            </div>
          )}
        </div>
      </footer>
    </div>

    {/* ================= FEUILLE DE MÉTRÉ (visible uniquement à l'impression) ================= */}
    <div className="feuille">
      <div style={{ borderBottom: "3px double #111", paddingBottom: 10, marginBottom: 14 }}>
        <div style={{ fontSize: 11, letterSpacing: "0.2em", textTransform: "uppercase" }}>Feuille de métré & liste de courses</div>
        <div style={{ fontSize: 24, fontWeight: 700, margin: "4px 0" }}>Projet de clôture — Saint-Rémy-de-Provence</div>
        <div style={{ fontSize: 12 }}>
          Édité le {new Date().toLocaleDateString("fr-FR")} · PLU en vigueur déc. 2025 · Zone {zone} · Document indicatif, non contractuel
        </div>
      </div>

      <table style={{ width: "100%", fontSize: 12.5, borderCollapse: "collapse", marginBottom: 14 }}>
        <tbody>
          <tr>
            <td style={{ border: "1px solid #999", padding: "6px 8px", width: "34%" }}>
              <b>Parcelles</b><br />
              {brut.length > 0
                ? brut.map((p) => p.ref + (p.contenance ? " (" + fmt(p.contenance, 0) + " m²)" : "")).join(" · ")
                : "Saisie manuelle des cotes"}
              {mitoyens.size > 0 ? <><br />{mitoyens.size} limite(s) mitoyenne(s) exclue(s)</> : null}
            </td>
            <td style={{ border: "1px solid #999", padding: "6px 8px" }}>
              <b>Métré</b><br />
              Périmètres cumulés : {fmt(perimetreTotal)} m · Ouvertures déduites : {fmt(parseFloat(ouvertures) || 0)} m<br />
              <span style={{ fontSize: 15, fontWeight: 700 }}>Linéaire à clôturer : {fmt(ml)} ml · Surface : {fmt(m2)} m²</span>
            </td>
          </tr>
          <tr>
            <td style={{ border: "1px solid #999", padding: "6px 8px" }}>
              <b>Clôture retenue</b><br />
              {type.nom}<br />Hauteur : {hauteur.toLocaleString("fr-FR")} m
            </td>
            <td style={{ border: "1px solid #999", padding: "6px 8px" }}>
              <b>Estimation fourniture + pose</b><br />
              <span style={{ fontSize: 16, fontWeight: 700 }}>{euro(coutMin)} — {euro(coutMax)}</span><br />
              hors terrassement, portail, évacuation · demander 2-3 devis
            </td>
          </tr>
        </tbody>
      </table>

      <div style={{ fontSize: 12.5, marginBottom: 14 }}>
        <b>Vérification PLU — {conforme ? "compatible sous réserve" : "NON CONFORME en l'état"}</b>
        <ul style={{ margin: "4px 0 0 16px", padding: 0 }}>
          {alertes.map((a, i) => (
            <li key={i} style={{ marginBottom: 2 }}>
              [{a.n === "stop" ? "BLOQUANT" : a.n === "warn" ? "ATTENTION" : "info"}] {a.t}
            </li>
          ))}
        </ul>
      </div>

      <div style={{ fontSize: 11, letterSpacing: "0.15em", textTransform: "uppercase", fontWeight: 700, marginBottom: 4 }}>
        Liste de courses — {type.nom}
      </div>
      <table style={{ width: "100%", fontSize: 12.5, borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ border: "1px solid #999", padding: "5px 8px", width: 24 }}>✔</th>
            <th style={{ border: "1px solid #999", padding: "5px 8px", textAlign: "left" }}>Fourniture</th>
            <th style={{ border: "1px solid #999", padding: "5px 8px", textAlign: "left" }}>Calcul</th>
            <th style={{ border: "1px solid #999", padding: "5px 8px" }}>Quantité</th>
            <th style={{ border: "1px solid #999", padding: "5px 8px", width: 90 }}>Prix relevé</th>
          </tr>
        </thead>
        <tbody>
          {guide.materiel.map((m, i) => (
            <tr key={i}>
              <td style={{ border: "1px solid #999", padding: "5px 8px", textAlign: "center" }}>☐</td>
              <td style={{ border: "1px solid #999", padding: "5px 8px" }}>{m[0]}</td>
              <td style={{ border: "1px solid #999", padding: "5px 8px", fontFamily: "monospace", fontSize: 11 }}>{m[1]}</td>
              <td style={{ border: "1px solid #999", padding: "5px 8px", textAlign: "center", fontWeight: 700 }}>{fmt(m[2])} {m[3]}</td>
              <td style={{ border: "1px solid #999", padding: "5px 8px" }}></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: 11.5, marginTop: 6 }}>
        Quantités théoriques : prévoir 5 à 10 % de marge. <b>Outillage :</b> {guide.outils}
      </p>

      <div style={{ marginTop: 12, fontSize: 11.5 }}>
        <b>Méthode de pose (résumé)</b>
        <ol style={{ margin: "4px 0 0 18px", padding: 0 }}>
          {guide.etapes.map((e, i) => <li key={i} style={{ marginBottom: 2 }}>{e}</li>)}
        </ol>
      </div>

      <div style={{ borderTop: "1px solid #999", marginTop: 14, paddingTop: 8, fontSize: 10 }}>
        Avant travaux : déclaration préalable en mairie (Cerfa 13703, urbanisme : 04 90 92 08 10) et DT-DICT sur
        reseaux-et-canalisations.gouv.fr. Sources : Plan Cadastral Informatisé (DGFiP) via API Carto — IGN, Licence
        Ouverte Etalab 2.0 · Règlement du PLU de Saint-Rémy-de-Provence (déc. 2025). Document indicatif ne valant ni
        bornage, ni autorisation, ni devis, ni notice fabricant. Éditeur : [Nom de l'éditeur] — {new Date().getFullYear()}.
      </div>
    </div>
    </>
  );
}
