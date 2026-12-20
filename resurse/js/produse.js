// Pagina de produse: filtrare, sortare, calculare, resetare (totul pe client; produsele nepotrivite doar se ascund)
window.addEventListener("DOMContentLoaded", function () {
    const lista = document.getElementById("produse-lista");
    const articole = Array.from(lista.querySelectorAll("article"));
    articole.forEach(function (a, i) { a.dataset.ordine = i; });   // ordinea initiala (pentru resetare)

    const inpNume = document.getElementById("inp-nume");
    const inpCantitate = document.getElementById("inp-cantitate");
    const valCantitate = document.getElementById("val-cantitate");
    const inpOrigine = document.getElementById("inp-origine");
    const selData = document.getElementById("sel-data");
    const selPret = document.getElementById("sel-pret");
    const chCadou = document.getElementById("ch-cadou");
    const inpDescriere = document.getElementById("inp-descriere");
    const faraRezultate = document.getElementById("fara-rezultate");

    // fara diacritice si cu litere mici, ca "zahar" sa gaseasca si "zahăr"
    function norm(t) {
        return String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    }

    // ---------- validare ----------
    function descriereValida() {
        const t = inpDescriere.value.trim();
        if (t == "") { return true; }
        return t.split(/\s+/).every(function (cuv) { return /^[+-][^+\-\s]+$/.test(cuv); });
    }
    function numeValid() {
        return /^[^0-9]*$/.test(inpNume.value);
    }
    function valideaza() {
        const okNume = numeValid();
        const okDesc = descriereValida();
        inpNume.classList.toggle("is-invalid", !okNume);
        inpDescriere.classList.toggle("is-invalid", !okDesc);   // si floating label-ul devine invalid
        if (!okNume || !okDesc) {
            alert("Valori invalide în filtre. Verifică câmpurile marcate cu roșu.");
            return false;
        }
        return true;
    }
    // se corecteaza automat cand valoarea devine valida
    inpNume.addEventListener("input", function () { inpNume.classList.toggle("is-invalid", !numeValid()); });
    inpDescriere.addEventListener("input", function () { inpDescriere.classList.toggle("is-invalid", !descriereValida()); });
    inpCantitate.addEventListener("input", function () { valCantitate.textContent = inpCantitate.value; });

    // ---------- filtrare ----------
    function filtreaza() {
        if (!valideaza()) { return false; }
        const nume = norm(inpNume.value.trim());
        const maxCant = Number(inpCantitate.value);
        const origine = norm(inpOrigine.value.trim());
        const gama = document.querySelector("input[name=gama]:checked").value;
        const etichete = Array.from(document.querySelectorAll("input[name=eticheta]:checked")).map(function (c) { return c.value; });
        const plus = [], minus = [];
        inpDescriere.value.trim().split(/\s+/).filter(Boolean).forEach(function (cuv) {
            (cuv[0] == "+" ? plus : minus).push(norm(cuv.slice(1)));
        });
        const intervale = Array.from(selPret.selectedOptions).map(function (o) { return o.value.split("-").map(Number); });
        const azi = new Date();
        let vizibile = 0;

        articole.forEach(function (a) {
            let ok = true;
            const desc = norm(a.dataset.descriere);
            const pret = Number(a.dataset.pret);
            const zile = (azi - new Date(a.dataset.data)) / 86400000;

            if (nume && !norm(a.dataset.nume).includes(nume)) { ok = false; }
            if (Number(a.dataset.cantitate) > maxCant) { ok = false; }
            if (origine && !norm(a.dataset.origine).includes(origine)) { ok = false; }
            if (gama != "toate" && a.dataset.gama != gama) { ok = false; }
            if (etichete.length && !etichete.some(function (e) { return a.dataset.etichete.split(",").includes(e); })) { ok = false; }
            if (chCadou.checked && a.dataset.cadou != "true") { ok = false; }
            if (plus.length && !plus.some(function (c) { return desc.includes(c); })) { ok = false; }
            if (minus.some(function (c) { return desc.includes(c); })) { ok = false; }
            if (selData.value == "luna" && zile > 30) { ok = false; }
            if (selData.value == "6luni" && zile > 183) { ok = false; }
            if (selData.value == "vechi" && zile <= 183) { ok = false; }
            if (intervale.length && !intervale.some(function (i) { return pret >= i[0] && pret <= i[1]; })) { ok = false; }

            a.classList.toggle("d-none", !ok);   // doar se ascunde, nu se sterge din DOM
            if (ok) { vizibile++; }
        });
        faraRezultate.classList.toggle("d-none", vizibile > 0);
        return true;
    }

    // ---------- sortare: dupa pret, iar la preturi egale dupa origine ----------
    function sorteaza(directie) {
        if (!valideaza()) { return; }
        articole.sort(function (a, b) {
            const dupaPret = Number(a.dataset.pret) - Number(b.dataset.pret);
            if (dupaPret != 0) { return directie * dupaPret; }
            return directie * a.dataset.origine.localeCompare(b.dataset.origine, "ro");
        });
        articole.forEach(function (a) { lista.appendChild(a); });
    }

    // ---------- calculare: media preturilor produselor afisate ----------
    function calculeaza() {
        if (!valideaza()) { return; }
        const vizibile = articole.filter(function (a) { return !a.classList.contains("d-none"); });
        const vechi = document.querySelector(".rezultat-calcul");
        if (vechi) { vechi.remove(); }
        const div = document.createElement("div");
        div.className = "rezultat-calcul";
        if (vizibile.length == 0) {
            div.textContent = "Niciun produs afișat, nu se poate calcula media.";
        } else {
            const suma = vizibile.reduce(function (s, a) { return s + Number(a.dataset.pret); }, 0);
            div.textContent = "Prețul mediu al celor " + vizibile.length + " produse afișate: " + (suma / vizibile.length).toFixed(2) + " RON";
        }
        document.body.appendChild(div);
        setTimeout(function () { div.remove(); }, 2000);   // dispare dupa 2 secunde
    }

    // ---------- resetare ----------
    function reseteaza() {
        if (!confirm("Sigur vrei să resetezi filtrele?")) { return; }
        inpNume.value = "";
        inpOrigine.value = "";
        inpDescriere.value = "";
        inpCantitate.value = inpCantitate.max;
        valCantitate.textContent = inpCantitate.max;
        document.getElementById("gama-toate").checked = true;
        selData.value = "oricare";
        Array.from(selPret.options).forEach(function (o) { o.selected = false; });
        document.querySelectorAll("input[name=eticheta]").forEach(function (c) { c.checked = false; });
        chCadou.checked = false;
        inpNume.classList.remove("is-invalid");
        inpDescriere.classList.remove("is-invalid");
        articole.sort(function (a, b) { return a.dataset.ordine - b.dataset.ordine; });   // ordinea initiala
        articole.forEach(function (a) { a.classList.remove("d-none"); lista.appendChild(a); });
        faraRezultate.classList.add("d-none");
    }

    document.getElementById("btn-filtreaza").addEventListener("click", filtreaza);
    document.getElementById("btn-sort-asc").addEventListener("click", function () { sorteaza(1); });
    document.getElementById("btn-sort-desc").addEventListener("click", function () { sorteaza(-1); });
    document.getElementById("btn-calculeaza").addEventListener("click", calculeaza);
    document.getElementById("btn-reseteaza").addEventListener("click", reseteaza);
});
