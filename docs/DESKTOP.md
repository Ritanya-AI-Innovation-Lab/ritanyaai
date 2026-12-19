# Ritanya QC desktop

The Electron client contains the Bengali, English and Hindi interface, inspection tools, SQLite, image screening and local SOP retrieval. It runs offline with a signed product license. Node, Java, Docker and a separate browser are unnecessary for installed users. The optional Spring Boot assistant, external models, Cognex hardware and hosted integrations use separately configured services.

## Install and activate

| Platform | Package | Instructions |
| --- | --- | --- |
| Windows x64 | Ritanya-QC-1.0.0-win-x64.exe | Run the NSIS wizard under the operator’s Windows account. Choose an installation folder and launch Ritanya QC. |
| Linux x64 | Ritanya-QC-1.0.0-linux-x64.tar.gz | Extract with `tar -xzf Ritanya-QC-1.0.0-linux-x64.tar.gz`. Run `sh ritanya-qc/install.sh` as the current desktop user. Open Ritanya QC from the application menu. For a portable session, run `./ritanya-qc/app/ritanya-qc` from the extracted directory. |
| macOS Intel and Apple silicon | Universal DMG from the macOS workflow | Open the DMG, drag Ritanya QC to Applications, then open it. A Mac build and Apple signing and notarization are required for the production release. |
| Linux AppImage | AppImage from the native Linux workflow | Give the AppImage execute permission and run it in a desktop environment that supports AppImage. |

The local Windows build lacks an OS publisher signature. Confirm the release source and checksums before testing. Use a trusted, signed build for distribution. Linux needs the system libraries required by Electron, including GTK, NSS and a working Chromium sandbox. Keep sandboxing enabled.

1. Start the app. Bengali is the default. Use the language menu for English or Hindi.
2. Select **লাইসেন্স ফাইল বাছুন** or **Choose license file (.lic)**. The desktop checks the signature against `desktop/issuer.pub`, the product code and the expiry. It shows the holder, license ID and date.
3. On first activation for an ID, create a local administrator with a username and a password of at least 14 characters. Use letters A–Z, digits, dot, hyphen or underscore for the username, beginning with a letter or digit. Store the password securely. The application stores a salted scrypt hash.
4. Choose **Activate license** and **Restart application**, then sign in. A licensed profile starts with an empty inspection history. The web evaluation dataset is separate.
5. Administrators can renew under **Settings → Ritanya QC Enterprise → Renew license**. If the license has expired, use the activation screen. Keep the license ID identical to retain the existing accounts and database. A new ID creates a separate local workspace.

## Storage and recovery

The application stores data in the Electron user data directory under `quality`. Common parent directories are `%APPDATA%\Ritanya QC` on Windows, `~/Library/Application Support/Ritanya QC` on macOS and `~/.config/Ritanya QC` on Linux. The app uses one per-user installation profile. Quit completely before backing up the entire quality folder. Keep backups encrypted and outside the installer directory. Restore together the database, any WAL and SHM files, accounts JSON, license and preferences. A signed license alone cannot recover missing records. Removing an app leaves the data directory in place.

The API listens on a temporary loopback port and expects a per-launch credential added by Electron. A locked desktop serves only activation assets. The renderer uses context isolation and sandboxing. Each license ID has a separate accounts file. To provision inspectors or viewers, use the account generation instructions in [Operations](OPERATIONS.md) and maintain the array in `accounts-ID.json` while the app is closed. Retain at least one administrator. Use only approved, trusted site settings for any external integrations.

## Issuer operations

The deployment owner retains the Ed25519 signing key. The initial key was created outside the repository in the issuing Windows user's local profile under `%LOCALAPPDATA%\Ritanya AI\QC Issuer\signing.pem`. Restrict access and make a separate encrypted backup before relying on this key. Transfer it to controlled signing storage for commercial issuance. Only the matching public key is pinned in the desktop application. Never send the signing key to a customer or add it to CI, a source archive or a deployment.

For an authorised customer, use the signed agreement’s ID, holder and UTC expiry. The following PowerShell example deliberately uses variables rather than sample commercial terms. Run it from the source directory on the issuing workstation.

```powershell
$key = Join-Path $env:LOCALAPPDATA 'Ritanya AI\QC Issuer\signing.pem'
$id = Read-Host 'Stable customer license ID'
$holder = Read-Host 'Approved license holder'
$until = Read-Host 'UTC expiration in ISO 8601 format with Z'
if ($id -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$') { throw 'Invalid ID' }
node server/access.mjs issue $key $id $holder $until "$id.lic"
```

Use a unique ID across all customers, including case variants. Avoid Windows device names and the reserved ID evaluation. The issuer command refuses to overwrite an existing file. Deliver the signed .lic separately to the designated holder. Protect it as an entitlement. Replacing the issuer key requires a new application build and corresponding replacement licenses.

Offline licensing checks local time. Entitlements are transferable files. Device binding, concurrent seat limits, remote revocation and clock rollback detection are outside this version. A digital entitlement is distinct from a customer contract and an operating system code-signing certificate.

## Building and release

Use Node 24 or 26 from the source directory. Run `npm ci`, `npm test` and `npm run desktop` for development. A first build downloads Electron. Output goes to `desktop-release/`.

| Host | Command |
| --- | --- |
| Windows | `npm run desktop:build -- --win nsis --x64` |
| Mac with Xcode | `npm run desktop:build -- --mac dmg --universal` |
| Linux | `npm run desktop:build -- --linux AppImage --x64` |
| Cross-build a Linux x64 archive | `npm run desktop:linux` |

For explicit target arguments use `npm run build` followed by `npm run desktop:package --` and the target flags. To test a packaged executable, run `npm run desktop:smoke -- "path to executable"` and optionally append the path to an internal test license. The smoke check uses a temporary user profile.

The [desktop workflow](../.github/workflows/desktop.yml) builds on native Windows, macOS and Linux runners when manually dispatched on the default branch of a private repository. It stores build artifacts inside GitHub Actions. It does not publish a release. Configure the desktop-release environment with approved publisher credentials for release builds. The Windows variables are WIN_CSC_LINK and WIN_CSC_KEY_PASSWORD. Apple builds use MAC_CSC_LINK, MAC_CSC_KEY_PASSWORD, APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD and APPLE_TEAM_ID. Check [Electron code signing](https://www.electronjs.org/docs/latest/tutorial/code-signing) before distributing. Keep the offline product license key separate from OS signing credentials.
