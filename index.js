const express = require("express");
const path = require("path");
const fs = require("fs");
const sass = require("sass");
const sharp = require("sharp");
const { Pool } = require("pg");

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
    obErori: null,
    folderScss: path.join(__dirname, "resurse", "scss"),
    folderCss: path.join(__dirname, "resurse", "css"),
    folderBackup: path.join(__dirname, "backup"),
    obGalerie: null,
    categorii: []   // valorile enumeratiei categ_produse din baza de date (pentru meniu)
};

// --- Baza de date PostgreSQL (se creeaza cu bd/baza_de_date.sql) ---
const client = new Pool({
    user: "espressoria_user",
    password: "espressoria",
    database: "espressoria",
    host: "localhost",
    port: 5432
});

// citeste din baza de date valorile enumeratiei (categoria mare) si cele ale gamei
async function citesteEnumuri() {
    const categ = await client.query("SELECT unnest(enum_range(NULL::categ_produse)) AS valoare");
    obGlobal.categorii = categ.rows.map(function (r) { return r.valoare; });
    const gama = await client.query("SELECT unnest(enum_range(NULL::gama_produse)) AS valoare");
    obGlobal.game = gama.rows.map(function (r) { return r.valoare; });
}
citesteEnumuri().catch(function (err) {
    console.log("Nu m-am putut conecta la baza de date (a fost creata cu bd/baza_de_date.sql?):", err.message);
});

// functii folosite in sabloanele EJS
const zileSapt = ["Duminică", "Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă"];
const luni = ["Ianuarie", "Februarie", "Martie", "Aprilie", "Mai", "Iunie", "Iulie", "August", "Septembrie", "Octombrie", "Noiembrie", "Decembrie"];
app.locals.formatData = function (d) {   // ex.: Sâmbătă, 15-Septembrie-2018
    d = new Date(d);
    return zileSapt[d.getDay()] + ", " + d.getDate() + "-" + luni[d.getMonth()] + "-" + d.getFullYear();
};
app.locals.dataIso = function (d) {
    d = new Date(d);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
};
app.locals.eticheta = function (valoare) {   // cafea_boabe -> Cafea boabe
    const t = String(valoare).replace(/_/g, " ");
    return t.charAt(0).toUpperCase() + t.slice(1);
};
// categoriile din meniu sunt disponibile in toate paginile (header-ul e comun)
app.use(function (req, res, next) {
    res.locals.categorii = obGlobal.categorii;
    next();
});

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

// --- Galeria statica ---
function initGalerie() {
    const caleJson = path.join(__dirname, "resurse", "json", "galerie.json");
    obGlobal.obGalerie = JSON.parse(fs.readFileSync(caleJson).toString("utf-8"));
}
initGalerie();

// creeaza (daca nu exista deja) variantele mai mici ale unei imagini, pentru ecran mediu si mic
async function genereazaVariante(numeImagine) {
    const folderGalerie = path.join(__dirname, obGlobal.obGalerie.cale_galerie);
    const variante = { mediu: 300, mic: 200 }; // latimile in px
    for (let nume in variante) {
        const folderVarianta = path.join(folderGalerie, nume);
        const caleVarianta = path.join(folderVarianta, numeImagine);
        if (!fs.existsSync(caleVarianta)) {
            fs.mkdirSync(folderVarianta, { recursive: true });
            await sharp(path.join(folderGalerie, numeImagine)).resize({ width: variante[nume] }).toFile(caleVarianta);
        }
    }
}

// alege imaginile in functie de ora curenta (sfertul de ora), maxim 10
async function pregatesteGalerie() {
    // PENTRU TEST: pune aici o data si o ora fixe, de exemplu: new Date(2026, 11, 13, 8, 20)
    const acum = new Date();
    const sfert = Math.floor(acum.getMinutes() / 15) + 1; // 1, 2, 3 sau 4

    const potrivite = obGlobal.obGalerie.imagini.filter(function (img) {
        return img.sfert_ora == sfert;
    }).slice(0, 10);

    const rezultat = [];
    for (let img of potrivite) {
        await genereazaVariante(img.cale_imagine);
        const cale = obGlobal.obGalerie.cale_galerie;
        rezultat.push({
            cale_mare: path.posix.join(cale, img.cale_imagine),
            cale_mediu: path.posix.join(cale, "mediu", img.cale_imagine),
            cale_mic: path.posix.join(cale, "mic", img.cale_imagine),
            titlu: img.titlu,
            descriere: img.descriere,
            alt: img.alt || img.cale_imagine,
            titlu_original: img.titlu_original,
            autor: img.autor,
            licenta: img.licenta,
            licenta_url: img.licenta_url,
            sursa: img.sursa
        });
    }
    return rezultat;
}

// --- Compilare automata scss ---
// caleScss, caleCss: cai absolute sau relative (la folderScss, respectiv folderCss)
// daca lipseste caleCss, rezultatul se salveaza in folderCss, cu numele fisierului scss si extensia .css
function compileazaScss(caleScss, caleCss) {
    if (!path.isAbsolute(caleScss)) {
        caleScss = path.join(obGlobal.folderScss, caleScss);
    }
    if (!caleCss) {
        caleCss = path.basename(caleScss, path.extname(caleScss)) + ".css";
    }
    if (!path.isAbsolute(caleCss)) {
        caleCss = path.join(obGlobal.folderCss, caleCss);
    }

    // backup: copiem css-ul vechi (daca exista) in backup/resurse/css
    if (fs.existsSync(caleCss)) {
        try {
            const folderBackupCss = path.join(obGlobal.folderBackup, "resurse", "css");
            fs.mkdirSync(folderBackupCss, { recursive: true });
            fs.copyFileSync(caleCss, path.join(folderBackupCss, path.basename(caleCss)));
        } catch (err) {
            console.log("Eroare la copierea in backup a fisierului " + caleCss + ":", err.message);
        }
    }

    try {
        const rezultat = sass.compile(caleScss, {
            style: "expanded",
            quietDeps: true,
            // bootstrap 5 foloseste inca @import, iar sass afiseaza avertismente pentru el
            silenceDeprecations: ["import", "global-builtin", "color-functions", "mixed-decls", "slash-div"]
        });
        fs.writeFileSync(caleCss, rezultat.css);
        console.log("Compilat: " + path.basename(caleScss) + " -> " + path.basename(caleCss));
    } catch (err) {
        console.log("Eroare la compilarea fisierului " + caleScss + ":", err.message);
    }
}

// fisierele care incep cu "_" sunt parti (partials) si nu se compileaza singure
function esteScssDeCompilat(numeFisier) {
    return numeFisier && numeFisier.endsWith(".scss") && !numeFisier.startsWith("_");
}

// compilare initiala, la pornirea serverului
for (let numeFisier of fs.readdirSync(obGlobal.folderScss)) {
    if (esteScssDeCompilat(numeFisier)) {
        compileazaScss(numeFisier);
    }
}

// compilare pe parcurs: la modificarea / crearea unui fisier scss
const timere = {};
fs.watch(obGlobal.folderScss, function (eveniment, numeFisier) {
    if (!numeFisier || !numeFisier.endsWith(".scss")) {
        return;
    }
    // fs.watch poate semnala aceeasi modificare de mai multe ori, deci asteptam putin
    clearTimeout(timere[numeFisier]);
    timere[numeFisier] = setTimeout(function () {
        if (!fs.existsSync(path.join(obGlobal.folderScss, numeFisier))) {
            return; // fisierul a fost sters
        }
        if (esteScssDeCompilat(numeFisier)) {
            compileazaScss(numeFisier);
        } else {
            // s-a modificat o parte (_fisier.scss): recompilam toate fisierele
            for (let nume of fs.readdirSync(obGlobal.folderScss)) {
                if (esteScssDeCompilat(nume)) {
                    compileazaScss(nume);
                }
            }
        }
    }, 200);
});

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
app.get(["/", "/index", "/home"], async function (req, res) {
    const imaginiGalerie = await pregatesteGalerie();
    res.render("pagini/index", { ip: req.ip, imaginiGalerie: imaginiGalerie });
});

// --- Pagina de produse: /produse (toate) sau /produse?tip=categorie (filtrare la nivel de server) ---
app.get("/produse", async function (req, res) {
    try {
        if (!obGlobal.categorii.length) {
            await citesteEnumuri();
        }
        const tip = req.query.tip;
        if (tip && !obGlobal.categorii.includes(tip)) {
            afisareEroare(res, 404);
            return;
        }
        const rezultat = tip
            ? await client.query("SELECT * FROM produse WHERE categorie_mare = $1 ORDER BY id", [tip])
            : await client.query("SELECT * FROM produse ORDER BY id");
        res.render("pagini/produse", {
            produse: rezultat.rows,
            tip: tip || "toate",
            categorii: obGlobal.categorii,
            game: obGlobal.game,
            ip: req.ip
        });
    } catch (err) {
        console.log(err);
        afisareEroare(res, null, "Eroare la baza de date", "Nu am putut citi produsele din baza de date. Verifică dacă PostgreSQL pornit și dacă ai rulat bd/baza_de_date.sql.");
    }
});

// --- Pagina unui produs: /produs/3 ---
app.get("/produs/:id", async function (req, res) {
    if (!/^\d+$/.test(req.params.id)) {
        afisareEroare(res, 404);
        return;
    }
    try {
        const rezultat = await client.query("SELECT * FROM produse WHERE id = $1", [req.params.id]);
        if (rezultat.rowCount == 0) {
            afisareEroare(res, 404, "Produsul nu există", "Nu am găsit niciun produs cu acest identificator.");
            return;
        }
        res.render("pagini/produs", { prod: rezultat.rows[0], ip: req.ip });
    } catch (err) {
        console.log(err);
        afisareEroare(res);
    }
});

// --- Orice cerere pentru un fisier .ejs => 400 Bad Request ---
app.get(/\.ejs$/, function (req, res) {
    afisareEroare(res, 400);
});

// --- Cerere generala /pagina => pagini/pagina.ejs (trebuie sa fie ULTIMUL app.get) ---
app.get("/*", async function (req, res) {
    const nume = req.path.replace(/\/+$/, "");
    // eroare.ejs e doar template pentru erori, iar ".." ar iesi din folderul paginilor
    if (nume == "/eroare" || nume.includes("..")) {
        afisareEroare(res, 404);
        return;
    }
    const imaginiGalerie = nume == "/galerie" ? await pregatesteGalerie() : [];
    res.render("pagini" + nume, { ip: req.ip, imaginiGalerie: imaginiGalerie }, function (eroare, rezultatRandare) {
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
