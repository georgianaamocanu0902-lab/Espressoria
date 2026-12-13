const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const port = 8080;

// --- Căile: __dirname, __filename, process.cwd() ---
console.log("Folderul fisierului index.js (__dirname):", __dirname);
console.log("Calea fisierului (__filename):", __filename);
console.log("Folderul curent de lucru (process.cwd()):", process.cwd());
// __dirname si process.cwd() NU sunt mereu la fel:
// __dirname = folderul in care se afla fisierul index.js (nu se schimba niciodata),
// process.cwd() = folderul din care a fost pornit "node" (se schimba dupa cum il pornesti).
// De exemplu, daca rulezi "node Espressoria/index.js" din Desktop, cwd = Desktop, iar __dirname = Desktop/Espressoria.

// --- Folderele in care aplicatia genereaza fisiere ---
const vect_foldere = ["temp", "logs", "backup", "fisiere_uploadate"];
for (let numeFolder of vect_foldere) {
    const caleFolder = path.join(__dirname, numeFolder);
    if (!fs.existsSync(caleFolder)) {
        fs.mkdirSync(caleFolder);
    }
}

// --- Setari EJS ---
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// --- Erori ---
const obGlobal = {
    obErori: null
};

function initErori() {
    const caleJson = path.join(__dirname, "resurse", "json", "erori.json");
    const continut = fs.readFileSync(caleJson).toString("utf-8");
    const obErori = JSON.parse(continut);

    // calea imaginii devine absoluta (cale de cerere catre server), folosind cale_baza
    obErori.eroare_default.imagine = path.posix.join(obErori.cale_baza, obErori.eroare_default.imagine);
    for (let eroare of obErori.info_erori) {
        eroare.imagine = path.posix.join(obErori.cale_baza, eroare.imagine);
    }
    obGlobal.obErori = obErori;
}
initErori();

function afisareEroare(res, identificator, titlu, text, imagine) {
    const eroare = obGlobal.obErori.info_erori.find(function (e) {
        return e.identificator == identificator;
    });
    // daca exista eroarea cu acel identificator, folosim datele ei; altfel eroare_default
    const date = eroare || obGlobal.obErori.eroare_default;

    if (eroare && eroare.status) {
        res.status(eroare.identificator);
    }
    // argumentele functiei au prioritate fata de datele din JSON
    res.render("pagini/eroare", {
        titlu: titlu || date.titlu,
        text: text || date.text,
        imagine: imagine || date.imagine
    });
}

// --- Fisiere statice ---
// cerere catre un folder din /resurse (fara fisier) => 403
app.use("/resurse", function (req, res, next) {
    if (req.path.endsWith("/")) {
        afisareEroare(res, 403);
    } else {
        next();
    }
});
app.use("/resurse", express.static(path.join(__dirname, "resurse")));

app.get("/favicon.ico", function (req, res) {
    res.sendFile(path.join(__dirname, "resurse", "ico", "favicon.ico"));
});

// --- Pagina principala ---
app.get(["/", "/index", "/home"], function (req, res) {
    res.render("pagini/index", { ip: req.ip });
});

// --- Orice cerere pentru un fisier .ejs => 400 Bad Request ---
app.get(/\.ejs$/, function (req, res) {
    afisareEroare(res, 400);
});

// --- Cerere generala /pagina => pagini/pagina.ejs (trebuie sa fie ULTIMUL app.get) ---
app.get("/*", function (req, res) {
    const nume = req.path.replace(/\/+$/, "");
    // eroare.ejs e doar template pentru erori, iar ".." ar iesi din folderul paginilor
    if (nume == "/eroare" || nume.includes("..")) {
        afisareEroare(res, 404);
        return;
    }
    res.render("pagini" + nume, { ip: req.ip }, function (eroare, rezultatRandare) {
        if (eroare) {
            if (eroare.message.startsWith("Failed to lookup view")) {
                afisareEroare(res, 404);
            } else {
                console.log(eroare);
                afisareEroare(res);
            }
        } else {
            res.send(rezultatRandare);
        }
    });
});

app.listen(port, function () {
    console.log("Serverul ruleaza pe portul " + port + ": http://localhost:" + port);
});
