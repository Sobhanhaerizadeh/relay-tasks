# Backend

Hier lebt die API von Relay.
Gebaut mit Python + FastAPI.



[cite_start]Willkommen im Backend-Repository für das Projekt **Relay**[cite: 749, 750]. [cite_start]Dieses Verzeichnis enthält die grundlegende Architektur und den ersten lauffähigen API-Prototypen, der im Rahmen von Phase 01 implementiert wurde[cite: 751, 823].

---

## 1. Voraussetzungen (Prerequisites)
Bevor du mit dem Setup beginnst, stelle sicher, dass folgende Software auf deinem System installiert ist:
* **Python** (Version 3.10 oder höher wird dringend empfohlen)
* **Pip** (Pythons Paketmanager, normalerweise bei Python enthalten)
* Ein Git-Client (z. B. GitHub Desktop oder Git CLI)

---

## 2. Installation & Lokales Setup
Folge diesen Schritten Schritt für Schritt, um das Backend auf deinem lokalen Rechner einzurichten. Öffne dazu dein Terminal im Verzeichnis `backend/`.

### Schritt 1: Virtuelle Umgebung (venv) erstellen
Um Konflikte mit anderen Python-Projekten zu vermeiden, erstellen wir eine isolierte Umgebung:
```bash
python -m venv venv
```

### Schritt 2: Virtuelle Umgebung aktivieren
```bash
# macOS / Linux
source venv/bin/activate

# Windows
venv\Scripts\activate
```

### Schritt 3: Abhängigkeiten installieren
```bash
pip install -r requirements.txt
```

### Schritt 4: Datenbank einrichten
Die Tabellen werden mit **Alembic** angelegt und geändert, nicht mehr beim Serverstart.
```bash
alembic upgrade head
```
Das legt `relay.db` an bzw. bringt sie auf den neuesten Stand. **Nach jedem `git pull` einmal ausführen.**

> Du hast schon eine `relay.db` aus der Zeit vor Alembic? Dann einmalig
> `alembic stamp head` ausführen (oder `relay.db` löschen) — sonst meldet
> `upgrade` „table users already exists“.

**Modell geändert?** Dann im selben PR eine Migration anlegen und die erzeugte Datei in `migrations/versions/` durchlesen:
```bash
alembic revision --autogenerate -m "kurze beschreibung"
alembic upgrade head
```

### Schritt 5: Server starten
```bash
uvicorn main:app --reload
```

Die API läuft jetzt unter `http://localhost:8000`.
Die interaktive Swagger-Dokumentation findest du unter `http://localhost:8000/docs`.


**Admin-Rechte vergeben:** Nur Admins dürfen Aufgaben bearbeiten und löschen. So machst du einen registrierten User zum Admin:
```bash
python make_admin.py <email>
```
Mehrmals ausführen schadet nicht. Einen API-Endpunkt dafür gibt es absichtlich nicht.