#!/usr/bin/env bash
# Makes the key that signs the practice's Android app. Run it once, on your own computer, in Git Bash or a terminal:
#   bash native/scripts/make-android-key.sh
# It writes to a folder in your home directory, outside the project, so the key cannot be committed by accident.
set -euo pipefail
# Keeps Git Bash on Windows from reading "/CN=..." as a folder.
export MSYS_NO_PATHCONV=1

folder="${1:-$HOME/abcoflaw-android-key}"
if [[ -e "$folder" ]]; then
  echo "There is already something at $folder. Keep that key: every update has to be signed with the same one." >&2
  exit 1
fi
mkdir -p "$folder"
chmod 700 "$folder"
cd "$folder"

openssl rand -hex 24 | tr -d '\r\n' > password.txt
# Google asks for a key that lasts well past 2033.
openssl req -x509 -newkey rsa:4096 -sha256 -days 10950 -nodes -keyout key.pem -out cert.pem -subj "/CN=AB and Co. Legal/C=IN" 2>/dev/null
openssl pkcs12 -export -name upload -inkey key.pem -in cert.pem -out upload.p12 -passout file:password.txt
rm key.pem cert.pem
openssl base64 -A -in upload.p12 -out keystore.txt

echo "Done. In $folder:"
echo "  keystore.txt  -> GitHub secret ANDROID_KEYSTORE"
echo "  password.txt  -> GitHub secret ANDROID_KEYSTORE_PASSWORD"
echo "Keep a copy of the whole folder somewhere safe, like a password manager. Never send it in a chat."
