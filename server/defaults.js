// Grundfassung der Inhalte. Im Admin-Bereich (/admin) änderbar, Änderungen landen in der Datenbank.
// {email} und {telefon} werden beim Anzeigen durch die Kontaktdaten ersetzt.
export const DEFAULTS = {
  email: 'kontakt@zerosecond.de',
  phone: '+49 555 0123456',
  impressum: `## Angaben gemäß § 5 DDG
zeroSecond GbR
[Straße Hausnummer]
[PLZ Ort]

## Vertreten durch
Die Gesellschafter [Vorname Nachname], [Vorname Nachname] und [Vorname Nachname]

## Kontakt
Telefon: {telefon}
E-Mail: {email}

## Umsatzsteuer
Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: [USt-IdNr., falls vorhanden; sonst diesen Abschnitt löschen]

## Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV
[Vorname Nachname]
[Straße Hausnummer, PLZ Ort]

## Verbraucherstreitbeilegung
Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.`,
  datenschutz: `## 1. Verantwortlicher
zeroSecond GbR, [Straße Hausnummer], [PLZ Ort]
E-Mail: {email}, Telefon: {telefon}

## 2. Überblick
Wir verarbeiten personenbezogene Daten nur, soweit es für den Betrieb dieser Website, die Bearbeitung eurer Anfragen und die Durchführung unserer Leistungen nötig ist.

## 3. Hosting und Server-Logfiles
Diese Website läuft auf einem Server bei [Name und Anschrift des Hosting-Anbieters]. Beim Aufruf der Seite werden automatisch Server-Logfiles erfasst: IP-Adresse, Datum und Uhrzeit, aufgerufene Seite, Browser und Betriebssystem. Das dient dem sicheren und stabilen Betrieb (Art. 6 Abs. 1 lit. f DSGVO). Mit dem Anbieter besteht ein Vertrag zur Auftragsverarbeitung. Schriftarten und Programmbibliotheken liefern wir selbst aus, es werden dafür keine Daten an Dritte übertragen.

## 4. Buchungsanfragen und Kontakt
Wenn ihr uns eine Buchungsanfrage oder E-Mail schickt, verarbeiten wir die angegebenen Daten: Name, gegebenenfalls Firma, E-Mail-Adresse, Telefonnummer, Veranstaltungsort, Datum, Uhrzeit, Gästezahl und eure Nachricht. Zweck ist die Bearbeitung der Anfrage und die Durchführung der Buchung (Art. 6 Abs. 1 lit. b DSGVO). Wir löschen die Daten, wenn sie dafür nicht mehr gebraucht werden, soweit keine gesetzlichen Aufbewahrungspflichten bestehen (zum Beispiel bis zu 10 Jahre für Rechnungen). Die Anfragen speichern wir in unserer Datenbank auf dem genannten Server. Für den Versand von Bestätigungs-E-Mails nutzen wir [Name des E-Mail-Anbieters].

## 5. Admin-Bereich und Cookies
Für die Anmeldung im Admin-Bereich setzen wir ein technisch notwendiges Sitzungs-Cookie. Besucher der Website erhalten keine Cookies und werden nicht getrackt.

## 6. Aufnahmen auf Veranstaltungen
Wenn ihr euch auf einer Veranstaltung mit unserer Fotobox aufnehmen lasst, verarbeiten wir die Fotos und Clips, um sie euch per QR-Code und Galerie bereitzustellen (Art. 6 Abs. 1 lit. b DSGVO). Wir löschen die Aufnahmen nach [Anzahl] Tagen. Als Demo auf dieser Website zeigen wir Aufnahmen nur mit ausdrücklicher Einwilligung der abgebildeten Personen (Art. 6 Abs. 1 lit. a DSGVO).

## 7. Eure Rechte
Ihr habt das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21). Eine erteilte Einwilligung könnt ihr jederzeit für die Zukunft widerrufen (Art. 7 Abs. 3). Außerdem könnt ihr euch bei einer Datenschutz-Aufsichtsbehörde beschweren, zum Beispiel bei [Landesdatenschutzbehörde eures Bundeslandes].

## 8. Stand
[Monat Jahr]`,
};

export const SETTING_KEYS = Object.keys(DEFAULTS);
