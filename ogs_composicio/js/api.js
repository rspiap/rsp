/**
 * js/api.js
 * Connexió a l'API de Dades Obertes i conversió d'una entitat al format tabular de l'Excel.
 */
window.RSP = window.RSP || {};

(function (RSP) {
    let rawAPIData = null;

    const normId = (id) => (id ? parseInt(id, 10).toString() : null);

    RSP.Api = {
        hasData() {
            return rawAPIData !== null;
        },

        async syncAll(onProgress) {
            if (onProgress) onProgress("Descarregant dades de la Generalitat (entitats, membres, persones, mesures)...");

            const [entities, members, persons, measures] = await Promise.all([
                fetch(RSP.API_URLS.entities).then((r) => {
                    if (!r.ok) throw new Error(`HTTP ${r.status} en entitats`);
                    return r.json();
                }),
                fetch(RSP.API_URLS.members).then((r) => {
                    if (!r.ok) throw new Error(`HTTP ${r.status} en membres`);
                    return r.json();
                }),
                fetch(RSP.API_URLS.persons).then((r) => {
                    if (!r.ok) throw new Error(`HTTP ${r.status} en persones`);
                    return r.json();
                }),
                fetch(RSP.API_URLS.measures).then((r) => {
                    if (!r.ok) throw new Error(`HTTP ${r.status} en mesures`);
                    return r.json();
                })
            ]);

            const masterEntities = new Map();
            entities.forEach((e) => {
                const id = normId(e.n_mero_de_registre);
                if (id && e.denominaci) masterEntities.set(id, e.denominaci);
            });
            members.forEach((m) => {
                const id = normId(m.n_mero_de_registre);
                if (id && m.denominaci && !masterEntities.has(id)) {
                    masterEntities.set(id, m.denominaci);
                }
            });

            rawAPIData = { entities, members, persons, measures, masterEntities };
            return this.getEntityList();
        },

        getEntityList() {
            if (!rawAPIData) return [];
            return Array.from(rawAPIData.masterEntities.entries()).sort((a, b) =>
                a[1].localeCompare(b[1], "ca")
            );
        },

        /**
         * Construeix les files de Persones OGS i el mapa de Dret de vot de Membres OGS
         * per a una única entitat seleccionada.
         */
        buildEntityRows(entityId) {
            if (!rawAPIData) throw new Error("No hi ha dades de l'API carregades.");
            const { members, persons, measures, masterEntities } = rawAPIData;

            const entityName = masterEntities.get(entityId) || `Entitat ${entityId}`;
            const measureRec = measures.find((m) => normId(m.n_mero_de_registre) === entityId);
            const mesura = measureRec ? (measureRec.mesura_de_la_participaci || "") : "";
            const isTitularitat = mesura.toLowerCase().includes("titularitat");

            const entMembers = members.filter((m) => normId(m.n_mero_de_registre) === entityId);
            const entPersons = persons.filter((p) => normId(p.n_mero_de_registre) === entityId);

            // Agrupar persones per denominació de membre
            const personByMember = new Map();
            entPersons.forEach((p) => {
                const mName = (p.membre || "").trim();
                if (!personByMember.has(mName)) personByMember.set(mName, []);

                const qual = p.qualificador_de_persona_f_sica_jur_dica_o_vacant;
                let pName = "";
                if (qual === "Vacant") {
                    pName = "No informat";
                } else if (qual === "P. Jurídica") {
                    pName = `${p.nom_representant_p_jur_dica || ""} ${p.cognoms_representant_p_jur_dica || ""}`.trim();
                    if (!pName) pName = p.denominaci_social || "P. Jurídica";
                } else {
                    pName = `${p.nom || ""} ${p.cognoms || ""}`.trim();
                    if (!pName) pName = "No informat";
                }
                personByMember.get(mName).push(pName);
            });

            const rows = [];
            const membresVotes = {};
            const handledMembers = new Set();

            entMembers.forEach((m) => {
                const mName = (m.denominaci_membre || "").trim();
                if (!mName) return;
                handledMembers.add(mName);

                // Regla usuari: Els membres no partícips s'agrupen com a "No partícip"
                const isParticip = m.membre_part_cip === "Sí";
                const participName = isParticip ? (m.part_cip_o_organisme || "Altres").trim() : "No partícip";

                // Dret de vot
                let vote = "";
                if (isTitularitat || m.dret_de_vot === "Sí") {
                    vote = "SI";
                } else if (m.dret_de_vot === "No") {
                    vote = "NO";
                }
                if (!(mName in membresVotes)) {
                    membresVotes[mName] = vote;
                }

                const assignedPersons = personByMember.get(mName) || [];
                const expectedCount = parseInt(m.nombre_de_membres, 10) || 0;

                assignedPersons.forEach((nom) => {
                    rows.push({ nom, membre: mName, particip: participName });
                });

                // Si falten places fins a nombre_de_membres, s'informen com a "No informat"
                for (let i = assignedPersons.length; i < expectedCount; i++) {
                    rows.push({ nom: "No informat", membre: mName, particip: participName });
                }

                // Si el membre té 0 persones i 0 expectedCount, no s'afegeix fila a Persones OGS (o sí? A l'Excel només hi ha persones/places)
            });

            // Si hi ha persones a l'API amb un membre que no apareixia a `members`
            personByMember.forEach((names, mName) => {
                if (!handledMembers.has(mName)) {
                    names.forEach((nom) => {
                        rows.push({ nom, membre: mName, particip: "No partícip" });
                    });
                    if (!(mName in membresVotes)) {
                        membresVotes[mName] = "";
                    }
                }
            });

            return {
                entityId,
                entityName,
                mesura,
                persones: rows,
                membresVotes
            };
        }
    };
})(window.RSP);
