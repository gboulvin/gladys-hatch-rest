# Hatch Rest

Steuern Sie Ihre Hatch-Rest-Nachtlichter und White-Noise-Geräte aus Gladys: Licht, Farbe, Klänge, Lautstärke und Akkustand.

## Unterstützte Geräte

Rest der 2. Generation und Rest+ der 2. Generation. Andere Hatch-Produkte (Rest Mini, Rest+ der 1. Generation, Restore, Rest Baby) werden noch nicht unterstützt. Einen Akku gibt es nur beim Rest+.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Hatch Rest** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Öffnen Sie den Reiter **Konfiguration** und geben Sie **E-Mail** und **Passwort** Ihres Hatch-Kontos ein (das der Hatch-Baby-App). Speichern Sie: Die Integration meldet sich an, findet alle unterstützten Rest des Kontos und zeigt ihren Status. Die Schaltfläche **Neu verbinden und Geräte aktualisieren** meldet sich erneut an (zum Beispiel nach dem Hinzufügen eines Rest in der Hatch-App).

Die Rest werden über die **Hatch-Cloud** erreicht: Es gibt keine lokale Steuerung, und sowohl Gladys als auch der Rest benötigen Internet. Ein falsches Passwort oder eine Ratenbegrenzung von Hatch wird im Status der Integration angezeigt; die Integration versucht es selbstständig mit wachsenden Abständen erneut.

## Verwendung

Öffnen Sie den Reiter **Erkennung** und fügen Sie Ihre Rest hinzu. Jedes Gerät bietet:

- **Licht**, **Helligkeit** und **Farbe**: das Nachtlicht;
- **Klang** (abspielen oder stoppen) und **Lautstärke**: das Geräuschgerät;
- **Akku** und **Laden** (nur Rest+).

Änderungen über die Hatch-App oder direkt am Rest erscheinen nach wenigen Sekunden in Gladys.

## Szenen und Dashboards

Szenen-Auslöser:

- **Akku schwach**: Ein Rest+ ist auf 20 % oder weniger gefallen (Variablen: Gerätename, Akkustand);
- **Verbindung geändert**: Ein Rest ist online oder offline gegangen (Variablen: Gerätename, neuer Status).

Szenen-Aktionen:

- **Klang abspielen**: Klang wählen (weißes Rauschen, Ozean, Regen, Wiegenlieder ...) und optionale Lautstärke;
- **Licht einstellen**: eine Farbe als Hex-Wert (zum Beispiel `#FF8800`) und eine Helligkeit, 0 schaltet das Licht aus;
- **Klang und Licht ausschalten**.

Dashboard-Widget **Hatch Rest**: Verbindung und aktueller Klang jedes Rest, Lautstärke und Akku sowie eine Taste zum Ausschalten.

## Hilfe

Fragen oder Probleme? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder öffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-hatch-rest/issues). Diese Integration nutzt das inoffizielle Hatch-Protokoll, das im Projekt [ha_hatch](https://github.com/dahlb/ha_hatch) dokumentiert ist, und steht in keiner Verbindung zu Hatch.
