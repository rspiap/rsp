/**
 * js/calculator.js
 * Motor de càlcul idèntic a les fórmules de l'Excel:
 * - Persones OGS: VLOOKUP de Dret de vot + Percentatge = 1/SUM(D:D)*100*D_i
 * - Membres OGS: UNIQUE(Membre, Partícip) + COUNTIF + SUMIF
 * - Partícips: UNIQUE(Partícip) + COUNTIF + SUMIF
 */
window.RSP = window.RSP || {};

(function (RSP) {
    RSP.Calculator = {
        compute(persones, membresVotes) {
            // 1. Membres OGS: parelles úniques (membre, particip) en ordre d'aparició
            const membrePairSet = new Set();
            const membresList = [];
            const firstVoteByMembre = new Map();

            persones.forEach((p) => {
                const m = (p.membre || "").trim();
                const part = (p.particip || "").trim();
                if (!m && !part) return;

                const pairKey = `${m}\u0000${part}`;
                if (!membrePairSet.has(pairKey)) {
                    membrePairSet.add(pairKey);
                    const vote = membresVotes[m] !== undefined ? membresVotes[m] : "";
                    membresList.push({
                        membre: m,
                        particip: part,
                        dretVot: vote
                    });
                    if (!firstVoteByMembre.has(m)) {
                        firstVoteByMembre.set(m, vote);
                    }
                }
            });

            // 2. Persones OGS: calcular Dret de vot (col D)
            let totalVotes = 0;
            const personesStep1 = persones.map((p) => {
                const m = (p.membre || "").trim();
                if (!m || !firstVoteByMembre.has(m)) {
                    return {
                        ...p,
                        dretVotDisplay: "#N/A",
                        dretVotNum: null,
                        hasVoteError: true
                    };
                }
                const vote = firstVoteByMembre.get(m);
                if (vote === "") {
                    return {
                        ...p,
                        dretVotDisplay: "Introdueix dret de vot a la pestanya Membres OGS",
                        dretVotNum: null,
                        hasVoteError: true
                    };
                }
                const num = vote === "SI" ? 1 : 0;
                totalVotes += num;
                return {
                    ...p,
                    dretVotDisplay: num,
                    dretVotNum: num,
                    hasVoteError: false
                };
            });

            // 3. Persones OGS: calcular Percentatge (col E) i ISERROR(E)
            let missingVoteCount = 0;
            const personesComputed = personesStep1.map((p) => {
                if (p.hasVoteError) {
                    missingVoteCount++;
                    return {
                        ...p,
                        percentatge: null,
                        percentatgeDisplay: p.dretVotDisplay === "#N/A" ? "#N/A" : "#VALUE!",
                        isError: true
                    };
                }
                if (totalVotes === 0) {
                    return {
                        ...p,
                        percentatge: null,
                        percentatgeDisplay: "#DIV/0!",
                        isError: true
                    };
                }
                const pct = (1 / totalVotes) * 100 * p.dretVotNum;
                return {
                    ...p,
                    percentatge: pct,
                    percentatgeDisplay: pct.toFixed(2),
                    isError: false
                };
            });

            // 4. Membres OGS: COUNTIFS persones i SUMIFS percentatge per parella (Membre, Partícip)
            const memberPersonCount = new Map();
            const memberPctSum = new Map();
            personesComputed.forEach((p) => {
                const m = (p.membre || "").trim();
                const part = (p.particip || "").trim();
                const pairKey = `${m}\u0000${part}`;
                memberPersonCount.set(pairKey, (memberPersonCount.get(pairKey) || 0) + 1);
                if (p.percentatge !== null) {
                    memberPctSum.set(pairKey, (memberPctSum.get(pairKey) || 0) + p.percentatge);
                }
            });

            const membresComputed = membresList.map((item) => {
                const pairKey = `${item.membre}\u0000${item.particip}`;
                const count = memberPersonCount.get(pairKey) || 0;
                const pct = memberPctSum.get(pairKey) || 0;
                return {
                    ...item,
                    personesCount: count,
                    percentatge: pct,
                    percentatgeDisplay: pct.toFixed(2)
                };
            });

            // 5. Partícips: UNIQUE(Partícip) + COUNTIF + SUMIF
            const participSet = new Set();
            const participList = [];
            persones.forEach((p) => {
                const part = (p.particip || "").trim();
                if (!part) return;
                if (!participSet.has(part)) {
                    participSet.add(part);
                    participList.push(part);
                }
            });

            const participPersonCount = new Map();
            personesComputed.forEach((p) => {
                const part = (p.particip || "").trim();
                if (!part) return;
                participPersonCount.set(part, (participPersonCount.get(part) || 0) + 1);
            });

            const participPctSum = new Map();
            membresComputed.forEach((m) => {
                const part = m.particip;
                if (!part) return;
                participPctSum.set(part, (participPctSum.get(part) || 0) + m.percentatge);
            });

            const participsComputed = participList.map((part) => {
                const count = participPersonCount.get(part) || 0;
                const pct = participPctSum.get(part) || 0;
                return {
                    particip: part,
                    numPersones: count,
                    percentatge: pct,
                    percentatgeDisplay: pct.toFixed(2)
                };
            });

            const totalPct = personesComputed.reduce((acc, p) => acc + (p.percentatge || 0), 0);

            return {
                persones: personesComputed,
                membres: membresComputed,
                particips: participsComputed,
                summary: {
                    totalPersons: personesComputed.length,
                    votingPersons: totalVotes,
                    totalMembers: membresComputed.length,
                    totalParticips: participsComputed.length,
                    totalPct,
                    missingVoteCount
                }
            };
        }
    };
})(window.RSP);
