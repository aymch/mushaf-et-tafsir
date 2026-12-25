#!/usr/bin/env bash
# Makes the key that signs what is sent to Google Play. To be run once, by the owner of the app, on their own computer:
#   bash scripts/make_upload_key.sh
# Everything goes to ~/al-khalil-cle, outside the repository. The password is typed, never shown nor written.
set -euo pipefail
umask 077
OUT="${1:-$HOME/al-khalil-cle}"
if [ -e "$OUT/upload.p12" ]; then echo "Une clé existe déjà dans $OUT : rien n'a été changé."; exit 1; fi
read -rsp "Choisissez un mot de passe (12 caractères au moins) : " PASSWORD; echo
[ "${#PASSWORD}" -ge 12 ] || { echo "Trop court."; exit 1; }
read -rsp "Encore une fois : " AGAIN; echo
[ "$PASSWORD" = "$AGAIN" ] || { echo "Les deux ne sont pas identiques."; exit 1; }
mkdir -p "$OUT"; TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
openssl req -x509 -newkey rsa:4096 -sha256 -days 10950 -nodes -subj "/CN=Al-Khalil" -keyout "$TMP/key.pem" -out "$OUT/certificat.pem" 2>/dev/null
PASSWORD="$PASSWORD" openssl pkcs12 -export -name upload -inkey "$TMP/key.pem" -in "$OUT/certificat.pem" -out "$OUT/upload.p12" -passout env:PASSWORD
base64 -w0 "$OUT/upload.p12" > "$OUT/upload-base64.txt"
cat <<END

Clé créée dans $OUT
  upload.p12         la clé : gardez-en une copie ailleurs (clé USB, coffre de mots de passe)
  upload-base64.txt  le texte à coller dans le secret GitHub UPLOAD_KEY_BASE64
  certificat.pem     demandé par Google seulement si la clé est un jour perdue

Le mot de passe va dans le secret GitHub UPLOAD_KEY_PASSWORD, et dans votre coffre de mots de passe.
Ne mettez jamais ces fichiers dans le dépôt et ne les envoyez à personne.
END
