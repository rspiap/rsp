/**
 * js/config.js
 * Configuració d'endpoints de Dades Obertes de la Generalitat de Catalunya.
 */
window.RSP = window.RSP || {};

window.RSP.API_LIMIT = 300000;

window.RSP.API_URLS = {
    entities: `https://analisi.transparenciacatalunya.cat/resource/ex6p-6zmp.json?$limit=${window.RSP.API_LIMIT}`,
    members: `https://analisi.transparenciacatalunya.cat/resource/sexe-cpsh.json?$limit=${window.RSP.API_LIMIT}`,
    persons: `https://analisi.transparenciacatalunya.cat/resource/auai-ppkn.json?$limit=${window.RSP.API_LIMIT}`,
    measures: `https://analisi.transparenciacatalunya.cat/resource/gr39-ik6u.json?$limit=${window.RSP.API_LIMIT}`
};
