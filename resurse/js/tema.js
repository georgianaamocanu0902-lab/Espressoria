// Tema light / dark. Se salveaza in localStorage, deci ramane la urmatoarea intrare si pe toate paginile.
(function () {
    function citeste() {
        try { return localStorage.getItem("tema"); } catch (e) { return null; }
    }
    function salveaza(t) {
        try { localStorage.setItem("tema", t); } catch (e) { /* localStorage indisponibil */ }
    }
    function aplica(t) {
        document.documentElement.setAttribute("data-bs-theme", t);   // pentru componentele bootstrap
        document.documentElement.setAttribute("data-tema", t);       // pentru variabilele CSS ale site-ului
    }
    var tema = citeste();
    if (tema != "dark" && tema != "light") {
        tema = "light";
    }
    aplica(tema);

    window.addEventListener("DOMContentLoaded", function () {
        var sw = document.getElementById("sw-tema");
        var icon = document.getElementById("icon-tema");
        if (!sw) { return; }
        function actualizeazaIcon() {
            icon.className = sw.checked ? "bi bi-moon-stars-fill" : "bi bi-sun-fill";
        }
        sw.checked = (tema == "dark");
        actualizeazaIcon();
        sw.addEventListener("change", function () {
            tema = sw.checked ? "dark" : "light";
            aplica(tema);
            salveaza(tema);
            actualizeazaIcon();
        });
    });
})();
