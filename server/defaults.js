// Grundfassung der Inhalte für API-Endpunkte.
// {email} und {telefon} werden bei Bedarf durch die Kontaktdaten ersetzt.
export const DEFAULTS = {
  email: 'kontakt@zerosecond.de',
  phone: '+49 1590 172 1336',
  impressum: `## Angaben gemäß § 5 DDG
zeroSecond ist ein gemeinsames Projekt von
Philipp Schulte zu Sodingen, Ben Donat, Luis Gasper und Julian Draganov
Graf-von-Pfeil-Straße 10
41469 Neuss

## Kontakt
Telefon: {telefon}
E-Mail: {email}

## Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV
Philipp Schulte zu Sodingen
Graf-von-Pfeil-Straße 10
41469 Neuss

## Verbraucherstreitbeilegung
Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.`,
  datenschutz: `## 1. Verantwortlicher
Philipp Schulte zu Sodingen, Ben Donat, Luis Gasper und Julian Draganov (zeroSecond)
Graf-von-Pfeil-Straße 10, 41469 Neuss
E-Mail: {email}, Telefon: {telefon}

## 2. Überblick
Wir verarbeiten personenbezogene Daten nur, soweit es für den Betrieb dieser Website, die Bearbeitung eurer Anfragen und die Durchführung unserer Leistungen nötig ist. Diese Website setzt keine Cookies und verwendet kein Tracking.

## 3. Hosting über GitHub Pages
Diese Website wird über GitHub Pages bereitgestellt, einen Dienst der GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, USA. Beim Aufruf der Seite verarbeitet GitHub technisch notwendige Daten wie eure IP-Adresse, Datum und Uhrzeit sowie Browser-Informationen, um die Seite auszuliefern und vor Angriffen zu schützen. Dabei können Daten in die USA übertragen werden. Rechtsgrundlage ist unser berechtigtes Interesse an einer sicheren und zuverlässigen Bereitstellung (Art. 6 Abs. 1 lit. f DSGVO). Für die Übermittlung in die USA nimmt GitHub am EU-U.S. Data Privacy Framework teil; für Unternehmen, die danach zertifiziert sind, gilt der Angemessenheitsbeschluss der EU-Kommission (Art. 45 DSGVO). Zusätzlich setzt GitHub die Standardvertragsklauseln der EU-Kommission ein (Art. 46 Abs. 2 lit. c DSGVO). Wir selbst werten diese Daten nicht aus. Mehr dazu in der Datenschutzerklärung von GitHub: https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement

## 4. Buchungsanfragen und Kontakt
Wenn ihr uns über das Buchungsformular oder per E-Mail kontaktiert, verarbeiten wir die angegebenen Daten: Name, gegebenenfalls Firma, E-Mail-Adresse, Telefonnummer, Veranstaltungsort, Datum, Uhrzeit, Gästezahl und eure Nachricht. Zweck ist die Bearbeitung der Anfrage und die Durchführung der Buchung (Art. 6 Abs. 1 lit. b DSGVO). Das Formular wird über den Dienst Formspree der Formspree, Inc., 21750 Hardy Oak Blvd Ste 104 #26968, San Antonio, TX 78258, USA, an uns übermittelt. Formspree empfängt die eingegebenen Daten, speichert sie auf Servern in den USA (Amazon Web Services) und leitet sie per E-Mail an uns weiter. Formspree verarbeitet die Daten dabei nur in unserem Auftrag als Auftragsverarbeiter (Art. 28 DSGVO). Für die Übermittlung in die USA stützt sich Formspree auf die Standardvertragsklauseln der EU-Kommission (Art. 46 Abs. 2 lit. c DSGVO). Mehr dazu in der Datenschutzerklärung von Formspree: https://formspree.io/legal/privacy-policy/. Ohne die Pflichtangaben im Formular können wir eure Anfrage nicht bearbeiten; alternativ erreicht ihr uns direkt per E-Mail oder Telefon. Wir löschen die Daten, wenn sie nicht mehr gebraucht werden, soweit keine gesetzlichen Aufbewahrungspflichten bestehen (zum Beispiel bis zu 10 Jahre für Rechnungen).

## 5. Aufnahmen auf Veranstaltungen
Wenn ihr euch auf einer Veranstaltung mit unserer Fotobox aufnehmen lasst, verarbeiten wir die Fotos und Clips, um sie euch per QR-Code und Galerie bereitzustellen (Art. 6 Abs. 1 lit. b DSGVO). Wir löschen die Aufnahmen nach 14 Tagen. Als Demo auf dieser Website zeigen wir Aufnahmen nur mit ausdrücklicher Einwilligung der abgebildeten Personen (Art. 6 Abs. 1 lit. a DSGVO).

## 6. Eure Rechte
Ihr habt das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21). Eine erteilte Einwilligung könnt ihr jederzeit für die Zukunft widerrufen (Art. 7 Abs. 3). Außerdem könnt ihr euch bei einer Datenschutz-Aufsichtsbehörde beschweren, insbesondere bei der für uns zuständigen Behörde (Art. 77 DSGVO):
Landesbeauftragte für Datenschutz und Informationsfreiheit Nordrhein-Westfalen (LDI NRW), Kavalleriestraße 2–4, 40213 Düsseldorf, Telefon: 0211 38424-0, E-Mail: poststelle@ldi.nrw.de, Website: https://www.ldi.nrw.de
Für die Ausübung eurer Rechte genügt eine formlose Nachricht an die oben genannte E-Mail-Adresse.

## 7. Stand
12.2026`,
};

export const SETTING_KEYS = Object.keys(DEFAULTS);
