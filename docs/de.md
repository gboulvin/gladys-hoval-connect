# Hoval Connect

Hoval Heizkessel und Wärmepumpen über die Hoval-Connect-Cloud überwachen und steuern.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Hoval Connect** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und geben Sie **E-Mail** und **Passwort** Ihres Hoval-Connect-Kontos ein (wie in der mobilen App). Mit **Verbindung testen** prüfen Sie sie. Das Aktualisierungsintervall beträgt standardmäßig 15 Minuten und kann nicht kürzer sein: Hoval verlangt das.

Die Integration nutzt nur die Hoval-Cloud (keine lokale Verbindung). Sie spricht mit demselben Dienst wie die mobile App, der keine offizielle öffentliche API ist: Hoval kann ihn ändern.

## Nutzung

Starten Sie eine Suche im Reiter Erkennung: Jeder Kreis Ihrer Anlagen wird zu einem Gerät.

- **Heizkreis (HK)**: Raum- und Vorlauftemperatur (Ist und Soll).
- **Warmwasser (WW)**: Temperatur und Sollwert.
- **Kessel / Wärmepumpe (BL)**: Kessel-, Soll- und Rücklauftemperatur.
- **Pufferspeicher (PS)**: Temperatur.
- **Lüftung HomeVent (HV)**: Außen- und Fortlufttemperatur, Feuchtigkeit.

Heiz-, Warmwasser- und Lüftungskreise haben außerdem einen Schalter **Betrieb**: an = Betrieb (Zeitprogramm `week1`), aus = Standby.

## Szenen und Dashboards

**Auslöser**

- _Hoval-Störung gemeldet_: Eine neue Störung erscheint an einer Anlage (Variablen: Anlage, Beschreibung, Code, Typ).
- _Programm eines Kreises geändert_: Ein Kreis hat das Programm gewechselt (Variablen: Kreis, neues und vorheriges Programm).

**Aktionen**

- _Kreis ein- oder ausschalten_, _Temporäre Temperatur festlegen_ (°C, 0,5 bis 24 Stunden oder bis Phasenende), _Temporäre Temperatur aufheben_, _Hoval-Daten aktualisieren_.

**Widget** _Hoval-Anlage_: aktuelle Temperaturen, Cloud-Verbindung, aktive Störungen und eine Aktualisieren-Schaltfläche.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-hoval-connect/issues).
