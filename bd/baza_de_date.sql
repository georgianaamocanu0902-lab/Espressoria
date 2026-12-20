-- =========================================================
-- Espressoria - baza de date (PostgreSQL)
-- Rulare (cu un utilizator care poate crea baze de date, de ex. postgres):
--     psql -U postgres -f baza_de_date.sql
-- =========================================================

-- utilizatorul folosit de aplicatie (are drepturi doar pe baza espressoria)
DROP DATABASE IF EXISTS espressoria;
DROP USER IF EXISTS espressoria_user;
CREATE USER espressoria_user WITH ENCRYPTED PASSWORD 'espressoria';
CREATE DATABASE espressoria;
GRANT ALL PRIVILEGES ON DATABASE espressoria TO espressoria_user;

\c espressoria

-- pe baze noi, in PostgreSQL 15+ schema public nu mai e deschisa tuturor
GRANT ALL ON SCHEMA public TO espressoria_user;

-- enumeratii: categoria mare (max. 5 valori, fara spatii) si gama (categoria mai putin importanta)
CREATE TYPE categ_produse AS ENUM ('cafea_boabe', 'cafea_macinata', 'cani_accesorii', 'ceaiuri');
CREATE TYPE gama_produse  AS ENUM ('clasica', 'premium', 'editie_limitata');

CREATE TABLE produse (
    id              SERIAL PRIMARY KEY,
    nume            VARCHAR(100) UNIQUE NOT NULL,
    descriere       TEXT,
    imagine         VARCHAR(300),                 -- doar calea catre imagine
    categorie_mare  categ_produse NOT NULL DEFAULT 'cafea_boabe',
    gama            gama_produse NOT NULL DEFAULT 'clasica',
    pret            NUMERIC(8,2) NOT NULL CHECK (pret >= 0),
    cantitate       INT NOT NULL CHECK (cantitate >= 0),   -- grame (cafea, ceai) sau mililitri / bucati (accesorii)
    data_adaugare   TIMESTAMP DEFAULT current_timestamp,
    origine         VARCHAR(50) NOT NULL,         -- o singura valoare
    etichete        VARCHAR(200),                 -- mai multe valori, separate prin virgula
    ambalaj_cadou   BOOLEAN NOT NULL DEFAULT FALSE
);

GRANT ALL ON TABLE produse TO espressoria_user;
GRANT USAGE, SELECT ON SEQUENCE produse_id_seq TO espressoria_user;

INSERT INTO produse (id, nume, descriere, imagine, categorie_mare, gama, pret, cantitate, data_adaugare, origine, etichete, ambalaj_cadou) VALUES
(1, 'Etiopia Yirgacheffe', 'Cafea de specialitate, boabe prăjite ușor, cu aromă florală și acidulată de citrice. Potrivită pentru filtru.', '/resurse/imagini/produse/etiopia-yirgacheffe.png', 'cafea_boabe', 'premium', 58.00, 250, '2026-12-12', 'Etiopia', 'fructat,floral,citrice', TRUE),
(2, 'Columbia Supremo', 'Boabe echilibrate, cu gust de ciocolată și caramel. Merge bine și la espresso, și la filtru.', '/resurse/imagini/produse/columbia-supremo.png', 'cafea_boabe', 'clasica', 45.00, 250, '2026-11-20', 'Columbia', 'ciocolata,caramel,nuci', FALSE),
(3, 'Brazilia Santos', 'Cafea blândă, cu corp plin și puțină acidulare, cu note de alune și cacao.', '/resurse/imagini/produse/brazilia-santos.png', 'cafea_boabe', 'clasica', 39.00, 500, '2026-09-03', 'Brazilia', 'nuci,cacao,dulce', FALSE),
(4, 'Kenya AA', 'Boabe intense, cu note de fructe roșii și coacăze negre. Cafea pentru cunoscători.', '/resurse/imagini/produse/kenya-aa.png', 'cafea_boabe', 'premium', 64.00, 250, '2026-12-01', 'Kenya', 'fructat,coacaze,vinos', TRUE),
(5, 'Espresso Blend Casa', 'Amestecul casei: trei origini, prăjire medie-închisă, cremă deasă și gust de ciocolată neagră.', '/resurse/imagini/produse/espresso-blend.png', 'cafea_boabe', 'clasica', 42.00, 1000, '2026-03-15', 'Brazilia', 'ciocolata,caramel,intens', FALSE),
(6, 'Guatemala Antigua Ediție limitată', 'Lot mic, cultivat la altitudine, cu note de cacao, condimente și zahăr ars. Se vinde doar în acest sezon.', '/resurse/imagini/produse/guatemala-antigua.png', 'cafea_boabe', 'editie_limitata', 72.00, 250, '2026-12-15', 'Guatemala', 'cacao,condimente,caramel', TRUE),
(7, 'Espresso măcinat fin', 'Cafea măcinată fin, pentru espressor și moka. Aromă puternică, de ciocolată și nuci prăjite.', '/resurse/imagini/produse/espresso-macinat.png', 'cafea_macinata', 'clasica', 32.00, 250, '2026-05-10', 'Brazilia', 'ciocolata,nuci,intens', FALSE),
(8, 'Filtru măcinat mediu', 'Măcinătură medie, pentru filtru, V60 și French press. Gust curat și dulceag.', '/resurse/imagini/produse/filtru-macinat.png', 'cafea_macinata', 'clasica', 34.00, 250, '2026-07-22', 'Columbia', 'caramel,dulce,fructat', FALSE),
(9, 'Decaf natural', 'Cafea fără cafeină, decafeinizată cu apă. Gust rotund, cu note de cacao și migdale.', '/resurse/imagini/produse/decaf-macinat.png', 'cafea_macinata', 'premium', 41.00, 250, '2026-10-30', 'Peru', 'cacao,migdale,dulce', FALSE),
(10, 'Moka italiană', 'Măcinătură specială pentru ibric moka, cu aromă intensă și cremă fină, ca la Roma.', '/resurse/imagini/produse/moka-italiana.png', 'cafea_macinata', 'clasica', 36.00, 500, '2026-02-14', 'Italia', 'intens,ciocolata,condimente', FALSE),
(11, 'Cană ceramică Espressoria', 'Cană din ceramică, cu logoul cafenelei, potrivită pentru espresso dublu sau cappuccino. Se poate spăla în mașina de vase.', '/resurse/imagini/produse/cana-ceramica.png', 'cani_accesorii', 'clasica', 49.00, 250, '2026-08-18', 'România', 'ceramica,logo,cadou', TRUE),
(12, 'Termos de voiaj 350 ml', 'Termos din inox, ține cafeaua fierbinte până la 6 ore. Capac etanș, bun pentru drum.', '/resurse/imagini/produse/termos-inox.png', 'cani_accesorii', 'premium', 119.00, 350, '2026-12-05', 'Germania', 'inox,calatorie', TRUE),
(13, 'Râșniță manuală', 'Râșniță cu bile din ceramică și reglaj pentru măcinătură fină sau grosieră. Ideală pentru cafea proaspătă acasă.', '/resurse/imagini/produse/rasnita-manuala.png', 'cani_accesorii', 'premium', 159.00, 150, '2026-04-02', 'Germania', 'ceramica,inox,manual', TRUE),
(14, 'Set filtru V60', 'Set cu pâlnie V60 din ceramică și 40 de filtre de hârtie, pentru cafea de filtru lentă, acasă.', '/resurse/imagini/produse/filtru-v60.png', 'cani_accesorii', 'editie_limitata', 89.00, 40, '2026-11-28', 'Japonia', 'ceramica,filtru,set', TRUE),
(15, 'Ceai verde Sencha', 'Ceai verde japonez, cu gust proaspăt, de iarbă și o ușoară dulceață marină.', '/resurse/imagini/produse/ceai-sencha.png', 'ceaiuri', 'premium', 28.00, 100, '2026-06-12', 'Japonia', 'vegetal,fresh,fara cafeina', FALSE),
(16, 'Earl Grey', 'Ceai negru cu bergamotă, cu miros fin de citrice. Bun și cu lapte.', '/resurse/imagini/produse/ceai-earl-grey.png', 'ceaiuri', 'clasica', 22.00, 100, '2026-01-20', 'Sri Lanka', 'citrice,floral,intens', FALSE),
(17, 'Ceai de fructe de pădure', 'Amestec fără cafeină de fructe de pădure, hibiscus și măceșe, bun cald sau rece.', '/resurse/imagini/produse/ceai-fructe.png', 'ceaiuri', 'clasica', 20.00, 100, '2026-12-08', 'România', 'fructat,fara cafeina,dulce', FALSE),
(18, 'Ceai de mentă din grădină', 'Frunze de mentă uscate la umbră. Ceai proaspăt, care se bea cald sau cu gheață.', '/resurse/imagini/produse/ceai-menta.png', 'ceaiuri', 'editie_limitata', 18.00, 50, '2026-12-17', 'România', 'vegetal,fresh,fara cafeina', TRUE);

-- dupa inserarea id-urilor explicite, sincronizam secventa
SELECT setval('produse_id_seq', (SELECT max(id) FROM produse));
