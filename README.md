# Postwerk

Add-on für Thunderbird ab Version 128. Es sortiert Mails in Kategorien und Ordner, fasst sie zusammen und entwirft Antworten. Unterstützt werden die Ollama API, Claude, Gemini und OpenAI-kompatible Dienste.

## Installieren
Die XPI unter [Releases](https://github.com/LukasTechhelpSupport2907/Postwerk/releases) laden und in Thunderbird über "Add-on aus Datei installieren" wählen.

## Selbst bauen
    cd addon
    zip -r ../postwerk.xpi .

## Datenschutz
Absender, Betreff und Mailtext gehen an den gewählten KI-Anbieter. Der Entwickler erhält keine Daten. API-Schlüssel liegen unverschlüsselt im Thunderbird-Profil.

## Fehler melden
Bitte als [Issue](https://github.com/LukasTechhelpSupport2907/Postwerk/issues), ohne Mailinhalte und API-Schlüssel.
