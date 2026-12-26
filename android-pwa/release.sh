#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
tools="$ANDROID_HOME/build-tools/36.0.0"
keys="${EASYPOS_SIGNING_DIR:-$HOME/.easypos-android}"
"${GRADLE:-gradle}" --max-workers 2 assembleRelease
apk=build/outputs/apk/release
version=$(node -p "require('./$apk/output-metadata.json').elements[0].versionName")
file="EasyPOS-$version.apk"
"$tools/apksigner" sign --ks "$keys/easypos.p12" --ks-key-alias easypos \
  --ks-pass "file:$keys/store.pass" --v4-signing-enabled false \
  --out "build/$file" "$apk/EasyPOS-release-unsigned.apk"
"$tools/apksigner" verify --verbose --print-certs "build/$file" > build/certs.txt
# Check the merged release manifest, including the activities used indirectly by Browser Helper.
"$tools/aapt" dump xmltree "build/$file" AndroidManifest.xml > build/release-manifest.txt
for activity in LauncherActivity ManageDataLauncherActivity FocusActivity; do
  grep -Fq "android:name(0x01010003)=\"com.google.androidbrowserhelper.trusted.$activity\"" build/release-manifest.txt || {
    echo "Missing browser activity: $activity" >&2
    exit 1
  }
done
node - "$file" <<'JS'
const fs = require('node:fs');
const metadata = require('./build/outputs/apk/release/output-metadata.json');
const links = require('../public/.well-known/assetlinks.json');
const cert = fs.readFileSync('build/certs.txt','utf8').match(/Signer #1 certificate SHA-256 digest: ([a-f0-9]+)/i)[1];
const fingerprint = cert.toUpperCase().match(/../g).join(':');
if (!links.some(({target})=>target.package_name===metadata.applicationId && target.sha256_cert_fingerprints.includes(fingerprint))) throw Error('APK signer or package does not match assetlinks.json');
fs.mkdirSync('../public/downloads',{recursive:true});
fs.copyFileSync('build/'+process.argv[2], '../public/downloads/'+process.argv[2]);
JS
echo "Verified $file"
