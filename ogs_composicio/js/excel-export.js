/**
 * js/excel-export.js
 * Genera i descarrega el fitxer .xlsx amb ExcelJS (100% client-side),
 * reproduint exactament les 3 pestanyes, fórmules, formats numèrics i estils condicionals.
 */
window.RSP = window.RSP || {};

(function (RSP) {
    RSP.ExcelExport = {
        async download(entityName, computedData) {
            if (typeof ExcelJS === "undefined") {
                throw new Error("No s'ha pogut carregar la llibreria ExcelJS. Comprova la connexió a internet.");
            }

            const { persones, membres, particips } = computedData;
            const wb = new ExcelJS.Workbook();
            wb.creator = "RSP Percentatges Automàtics";
            wb.created = new Date();

            // =========================================================================
            // 1. Pestanya: Persones OGS
            // =========================================================================
            const wsPersones = wb.addWorksheet("Persones OGS");
            wsPersones.columns = [
                { header: "Nom persona", key: "nom", width: 29.18 },
                { header: "Membre", key: "membre", width: 54.09 },
                { header: "Partícip", key: "particip", width: 47.82 },
                { header: "Dret de vot", key: "dretVot", width: 39.09 },
                { header: "Precentatge", key: "percentatge", width: 12.63 }
            ];

            persones.forEach((p, idx) => {
                const r = idx + 2;
                const row = wsPersones.getRow(r);
                row.getCell(1).value = p.nom || "";
                row.getCell(2).value = p.membre || "";
                row.getCell(3).value = p.particip || "";
                row.getCell(4).value = {
                    formula: `IF(VLOOKUP(B${r},'Membres OGS'!A:C,3,FALSE)="","Introdueix dret de vot a la pestanya Membres OGS",IF(VLOOKUP(B${r},'Membres OGS'!A:C,3,FALSE)="SI",1,0))`,
                    result: p.hasVoteError ? p.dretVotDisplay : p.dretVotNum
                };
                row.getCell(5).value = {
                    formula: `1/SUM(D:D)*100*D${r}`,
                    result: p.percentatge !== null ? p.percentatge : undefined
                };
                row.getCell(5).numFmt = "0.00";
                row.commit();
            });

            const maxPersonRow = Math.max(persones.length + 1, 2);

            // Estils condicionals exactes de l'Excel original:
            // Si E2 té error (ISERROR(E2)), les cel·les B (Membre) i D (Dret de vot) es pinten en vermell (#FF0000)
            wsPersones.addConditionalFormatting({
                ref: `B2:B${maxPersonRow}`,
                rules: [
                    {
                        type: "expression",
                        priority: 2,
                        formulae: ["ISERROR(E2)"],
                        style: {
                            fill: {
                                type: "pattern",
                                pattern: "solid",
                                fgColor: { argb: "FFFF0000" },
                                bgColor: { argb: "FFFF0000" }
                            }
                        }
                    }
                ]
            });

            wsPersones.addConditionalFormatting({
                ref: `D2:D${maxPersonRow}`,
                rules: [
                    {
                        type: "expression",
                        priority: 1,
                        formulae: ["ISERROR(E2)"],
                        style: {
                            fill: {
                                type: "pattern",
                                pattern: "solid",
                                fgColor: { argb: "FFFF0000" },
                                bgColor: { argb: "FFFF0000" }
                            }
                        }
                    }
                ]
            });

            // Validació personalitzada a la columna E (igual que a l'Excel original)
            for (let r = 2; r <= maxPersonRow; r++) {
                wsPersones.getCell(`E${r}`).dataValidation = {
                    type: "custom",
                    allowBlank: true,
                    showInputMessage: true,
                    showErrorMessage: true,
                    errorTitle: "DRET DE VOT!!!",
                    error: "fALTA EL DRET DE VOT",
                    formulae: ["IFERROR(E:E,E:E)"]
                };
            }

            // =========================================================================
            // 2. Pestanya: Membres OGS
            // =========================================================================
            const wsMembres = wb.addWorksheet("Membres OGS");
            wsMembres.columns = [
                { key: "membre", width: 51.18 },
                { key: "particip", width: 37.73 },
                { key: "dretVot", width: 12.0 },
                { key: "persones", width: 12.0 },
                { key: "percentatge", width: 12.0 }
            ];

            // Capçalera exacta amb _xlfn.UNIQUE a A1 (array formula)
            const maxMembreRow = Math.max(membres.length + 1, 2);
            const mHeader = wsMembres.getRow(1);
            mHeader.getCell(1).value = {
                shareType: "array",
                ref: `A1:B${maxMembreRow}`,
                formula: "_xlfn.UNIQUE('Persones OGS'!B:C)",
                result: "Membre"
            };
            mHeader.getCell(2).value = "Partícip";
            mHeader.getCell(3).value = "Dret de vot";
            mHeader.getCell(4).value = "Persones";
            mHeader.getCell(5).value = "Percentatge";
            mHeader.commit();

            membres.forEach((m, idx) => {
                const r = idx + 2;
                const row = wsMembres.getRow(r);
                // A i B s'omplen per el spill de UNIQUE('Persones OGS'!B:C), però hi posem
                // el valor en memòria cau o deixem que Excel el calculi?
                // Nota: si no escrivim res a A i B, en versions sense suport dinàmic quedarien buides;
                // en Excel 365, UNIQUE sobreescriu si hi ha valors i dona #SPILL!.
                // Per respectar exactament les fórmules originals, deixem A2:B buits perquè UNIQUE faci spill netament.
                row.getCell(3).value = m.dretVot || null;
                row.getCell(3).dataValidation = {
                    type: "list",
                    allowBlank: true,
                    formulae: ['"SI,NO"']
                };
                row.getCell(4).value = {
                    formula: `COUNTIFS('Persones OGS'!B:B,A${r},'Persones OGS'!C:C,B${r})`,
                    result: m.personesCount
                };
                row.getCell(5).value = {
                    formula: `SUMIFS('Persones OGS'!E:E,'Persones OGS'!B:B,A${r},'Persones OGS'!C:C,B${r})`,
                    result: m.percentatge
                };
                row.getCell(5).numFmt = "0.00";
                row.commit();
            });

            // =========================================================================
            // 3. Pestanya: Partícips
            // =========================================================================
            const wsParticips = wb.addWorksheet("Partícips");
            wsParticips.columns = [
                { key: "particip", width: 57.36 },
                { key: "numPersones", width: 13.45 },
                { key: "percentatge", width: 19.91 }
            ];

            const maxParticipRow = Math.max(particips.length + 1, 2);
            const pHeader = wsParticips.getRow(1);
            pHeader.getCell(1).value = {
                shareType: "array",
                ref: `A1:A${maxParticipRow}`,
                formula: "_xlfn.UNIQUE('Persones OGS'!C:C)",
                result: "Partícip"
            };
            pHeader.getCell(2).value = "Núm persones";
            pHeader.getCell(3).value = "Percentatge";
            pHeader.commit();

            particips.forEach((part, idx) => {
                const r = idx + 2;
                const row = wsParticips.getRow(r);
                row.getCell(2).value = {
                    formula: `COUNTIF('Persones OGS'!C:C,Partícips!A${r})`,
                    result: part.numPersones
                };
                row.getCell(3).value = {
                    formula: `SUMIF('Membres OGS'!B:B,Partícips!A${r},'Membres OGS'!E:E)`,
                    result: part.percentatge
                };
                row.getCell(3).numFmt = "0.00";
                row.commit();
            });

            // Generar i descarregar fitxer
            const buffer = await wb.xlsx.writeBuffer();
            const blob = new Blob([buffer], {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            });

            const safeName = (entityName || "RSP_Percentatges_OGS")
                .replace(/[\\/:*?"<>|]/g, "_")
                .slice(0, 80);
            const fileName = `${safeName}_Percentatges_OGS.xlsx`;

            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        },

        async importFile(file) {
            if (typeof ExcelJS === "undefined") {
                throw new Error("No s'ha pogut carregar la llibreria ExcelJS. Comprova la connexió a internet.");
            }

            const buffer = await file.arrayBuffer();
            const wb = new ExcelJS.Workbook();
            await wb.xlsx.load(buffer);

            const wsPersones = wb.getWorksheet("Persones OGS");
            if (!wsPersones) {
                throw new Error('El fitxer Excel no conté la pestanya "Persones OGS".');
            }

            const getCellText = (cell) => {
                if (!cell || cell.value === null || cell.value === undefined) return "";
                const v = cell.value;
                if (typeof v === "object") {
                    if (v.result !== undefined && v.result !== null) return String(v.result);
                    if (v.richText && Array.isArray(v.richText)) {
                        return v.richText.map((rt) => rt.text || "").join("");
                    }
                    if (v.text !== undefined) return String(v.text);
                    return "";
                }
                return String(v);
            };

            const persones = [];
            const fallbackVotesFromPersones = {};

            for (let r = 2; r <= wsPersones.rowCount; r++) {
                const row = wsPersones.getRow(r);
                const nom = getCellText(row.getCell(1)).trim();
                const membre = getCellText(row.getCell(2)).trim();
                const particip = getCellText(row.getCell(3)).trim();
                if (!nom && !membre && !particip) continue;

                persones.push({ nom, membre, particip });

                if (membre && !(membre in fallbackVotesFromPersones)) {
                    const voteRes = getCellText(row.getCell(4)).trim();
                    if (voteRes === "1") fallbackVotesFromPersones[membre] = "SI";
                    else if (voteRes === "0") fallbackVotesFromPersones[membre] = "NO";
                }
            }

            // Llegir Dret de vot de "Membres OGS"
            const membresVotes = {};
            const wsMembres = wb.getWorksheet("Membres OGS");
            if (wsMembres) {
                // Parelles úniques en ordre d'aparició per al cas que A:B no s'hagi desat amb spill
                const uniqueMembresOrder = [];
                const seenPairs = new Set();
                persones.forEach((p) => {
                    const key = `${p.membre}\u0000${p.particip}`;
                    if ((p.membre || p.particip) && !seenPairs.has(key)) {
                        seenPairs.add(key);
                        uniqueMembresOrder.push(p.membre);
                    }
                });

                for (let r = 2; r <= wsMembres.rowCount; r++) {
                    const row = wsMembres.getRow(r);
                    let mName = getCellText(row.getCell(1)).trim();
                    if (!mName && r - 2 < uniqueMembresOrder.length) {
                        mName = uniqueMembresOrder[r - 2];
                    }
                    if (!mName) continue;

                    const rawVote = getCellText(row.getCell(3)).trim().toUpperCase();
                    const normalizedVote = rawVote === "SI" || rawVote === "SÍ" ? "SI" : rawVote === "NO" ? "NO" : "";
                    if (!(mName in membresVotes)) {
                        membresVotes[mName] = normalizedVote;
                    }
                }
            }

            // Completar amb fallback si algun membre no tenia vot a Membres OGS
            Object.entries(fallbackVotesFromPersones).forEach(([m, v]) => {
                if (!(m in membresVotes) || membresVotes[m] === "") {
                    membresVotes[m] = v;
                }
            });

            const entityName = (file.name || "")
                .replace(/_Percentatges_OGS\.xlsx$/i, "")
                .replace(/\.xlsx$/i, "")
                .replace(/_/g, " ")
                .trim();

            return {
                entityName,
                persones,
                membresVotes
            };
        }
    };
})(window.RSP);
