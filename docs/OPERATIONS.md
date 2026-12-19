# Ritanya QC deployment and handover

## Build modes

Use the Windows launcher for single-computer evaluation or the Compose stack for the service architecture. The Windows launcher defaults to 4183, the bare Node command defaults to 4181, and Compose publishes only 127.0.0.1:4182. A site instance must have one writer. The optional Spring Boot service is internal. It never needs a public route.

The evaluation server opens as an administrator without a password. Only use sample or non-sensitive pilot data in this mode. All evaluation entries go to evaluation.db. Enterprise mode uses a separate file based on the signed entitlement ID. A new ID gives a new database, so keep the ID stable on renewal. Use encrypted disks and a restricted, backed-up local RQC_DATA directory outside any synchronised folder. SQLite must never be accessed by multiple cloud-synchronised copies.

## Enterprise provisioning

Ritanya’s authorised issuer should generate an Ed25519 pair in a private signing environment. The following command forms illustrate issuer operations. Substitute an approved customer ID, name, expiration timestamp and private paths. Never give the signing key to a customer, mount it in a container, put it in source control or include it in CI artifacts.

```sh
node server/access.mjs keys /secure/issuer.pem /secure/public.pem
node server/access.mjs issue /secure/issuer.pem CUSTOMER-ID "Customer name" 2027-12-31T23:59:59Z /secure/customer.lic
```

Copy only the matching public key and signed token to the runtime configuration directory. Protect the public key and code from modifications by the app account. A signature only enforces the configured trust root. Distribution to untrusted administrators requires a separate signing, hardening and entitlement strategy.

Generate each account on a trusted machine. Supply the password via standard input. The following PowerShell 7 example prompts without putting the password into shell history. Use 14 or more characters. Generate the accounts once and maintain the resulting file in your secret-management system.

```powershell
$accounts = @()
$accounts += (Read-Host 'Manager password' -MaskInput | node server/access.mjs user manager admin | ConvertFrom-Json)
$accounts += (Read-Host 'Inspector password' -MaskInput | node server/access.mjs user operator inspector | ConvertFrom-Json)
$accounts += (Read-Host 'Viewer password' -MaskInput | node server/access.mjs user reviewer viewer | ConvertFrom-Json)
ConvertTo-Json -InputObject $accounts | Set-Content -Encoding utf8 -LiteralPath C:\RitanyaConfig\users.json
```

Set RQC_MODE=enterprise, RQC_LICENSE, RQC_PUBLIC_KEY and RQC_USERS to the appropriate files for direct Node deployment. For Compose, set RQC_CONFIG_DIR to the absolute directory containing users.json, customer.lic, public.pem and a server.env based on ops/server.env.example. Mount only those files and optional approved SOPs. The Compose overlay supplies internal paths. Keep credentials away from OneDrive and the build context.

```sh
node ops/setup.mjs
docker compose -f compose.yaml -f compose.enterprise.yaml config --quiet
docker compose -f compose.yaml -f compose.enterprise.yaml up -d --build --wait
```

Sessions expire in eight hours and are cleared on service restart. Changing roles or revoking accounts requires a restart. Use an authenticated HTTPS proxy with RQC_EXTERNAL_HOST set to the approved hostname for off-machine access. This also sets secure cookies. Keep RQC_EXTERNAL_HOST unset during loopback HTTP tests. Do not expose any evaluation instance, model endpoint, database or camera protocol to the internet.

## Camera commissioning

[Cognex documents TCPServer and WriteDevice in the In-Sight Vision Suite spreadsheet](https://support.cognex.com/en/help-articles/in-sight-2d-test-tcp-ip-communication-with-in-sight-vision-suite-on-spreadsheet). The application uses that transport and a custom result schema. Confirm the exact camera model, firmware and licensed tools with the integrator. A compatible job must be programmed to emit the following record per inspected piece, terminated by CRLF.

```text
RQC1|SN00452|PO-9012|03|inline|FAIL|stitch|DS-01
RQC1|SN00453|PO-9012|03|inline|PASS|none|DS-01
```

The fields are version, unique event ID, PO, line 01–08, gate (fabric, inline, end or final), result (PASS, REVIEW or FAIL), defect (stitch, stain, hole, shade, other or none) and style code. Use a different event ID for each piece across job loads, restarts and shifts. Identifiers allow ASCII letters, digits, dots, underscores and hyphens. PASS requires none and FAIL requires a defect. The bridge accepts one primary defect per piece. A final-gate camera result is a piece check and does not release a lot.

Set RQC_CAMERA_HOST to the authorised controller address, RQC_CAMERA_PORT to the job's configured port and RQC_CAMERA_SITE to dhaka or la. The app initiates a read-only TCP connection. It reconnects after disconnection and deduplicates by site and event ID. Inspect Cameras & devices for incoming and rejected counts. This is an isolated plant-network interface with no protocol authentication or replay buffer. Use an approved segmented network, commissioned local bridge or secure tunnel. Implement controller-side replay and sequence-gap monitoring before unattended operation. Record the test-piece outcomes and verify time, line mapping, unplug/reconnect and duplicate handling. No commands are sent to a PLC.

## Knowledge and model serving

The desktop edition works with built-in Bengali, English and Hindi content. Add reviewed excerpts using [the SOP example](SOP.example.json). Use one language per row, unique revision-qualified IDs starting with SOP-, site dhaka or la, and up to 2,400 text characters per row. Set RQC_SOP_FILE to the server path, such as /run/ritanya/sop.json, and restart. Documents must be approved before indexing. Avoid secrets and personal data.

To add a private Ollama model, select a locally approved multilingual checkpoint, review its model terms and size, and set OLLAMA_MODEL to its exact installed name. Compose provides a private Ollama service. For an existing trusted endpoint set OLLAMA_URL and leave the ai profile disabled.

```sh
docker compose --profile ai up -d ollama
docker compose exec ollama ollama pull YOUR_APPROVED_MODEL
docker compose --profile ai up -d --wait
```

Spring Boot can also run directly on Java 21 or later. Build with Maven in assistant/ using `mvn clean package`. Run the JAR with SERVER_ADDRESS=127.0.0.1 and a random RQC_SERVICE_TOKEN of at least 32 characters. Point Node at RQC_ASSISTANT_URL=http://127.0.0.1:8080 and set the same service token. Set OLLAMA_URL to the local model server if needed. Direct Node launches read process environment variables. Compose uses .env substitution. Generation can take up to 45 seconds. The UI distinguishes generated drafts, plain retrieval and unavailable-model fallbacks. Validate citation faithfulness in all three languages before allowing operational use.

## Atlas and issue trackers

- [MongoDB Atlas](https://www.mongodb.com/docs/atlas/driver-connection/) uses RQC_MONGODB_URI in mongodb+srv format and optional RQC_MONGODB_DB. Grant a dedicated database user access to the inspection_summary collection and restrict network access to approved egress addresses. Licensed writes enqueue a summary in the same SQLite transaction. Sync upserts by entitlement plus inspection UUID, retries on failure and coalesces changes. Enabling sync later does not backfill earlier rows. Photos, order codes, notes and names stay out of the summary. This is a one-way reporting mirror. It is not a backup or system of record.
- [GitHub Issues](https://docs.github.com/en/rest/issues/issues#create-an-issue) uses RQC_GITHUB_REPO=owner/private-repo and a repository-scoped RQC_GITHUB_TOKEN with issue-write permission. Confirm visibility and membership before configuring it.
- [Jira Cloud](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues) uses RQC_JIRA_SITE, for example company.atlassian.net, plus RQC_JIRA_EMAIL, RQC_JIRA_TOKEN, RQC_JIRA_PROJECT and optionally RQC_JIRA_TYPE. Configure a compatible issue type whose required fields match the adapter.
- Admins open an unresolved saved inspection in Defect management and confirm the destination before creating a ticket. Only the inspection UUID, status, line, gate and defect count are sent. A local reservation prevents duplicate submissions. If delivery cannot be confirmed, check the destination by UUID and reconcile the pending reservation before retrying. Never automatically retry a possibly successful issue creation.
- Check Settings for configuration and Atlas pending count. Configured is not a successful external connectivity test. Test with segregated cloud resources and approved sample data first.

## Cloudflare and protected delivery

Create an access-controlled self-hosted application for the approved hostname with your identity provider and explicit allow rules. Store the remotely managed tunnel connector token in a restricted file outside the project. Set RQC_EXTERNAL_HOST and RQC_TUNNEL_TOKEN_PATH, configure the tunnel route to http://qc:4181, preserve the incoming host header, and disable caching of authenticated paths. Keep administrative and camera interfaces private. Review [Cloudflare's token-file instructions](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/configure-tunnels/run-parameters/).

```sh
docker compose -f compose.yaml -f compose.enterprise.yaml --profile tunnel up -d --wait
```

The [GitHub Actions workflow](../.github/workflows/quality.yml) tests Node, compiles the interface, tests Java inside the Docker build and checks multilingual retrieval across services. It supports pushes to main, master and codex branches and pull requests. The release and deployment jobs require manual dispatch on the default branch of a private repository. Configure required reviewers for the registry and factory environments before enabling them. Protect the default branch. Use private GHCR packages and a dedicated, trusted Linux runner labelled ritanya-qc with read-only registry credentials and /etc/ritanya/deploy.env. Keep untrusted PR jobs away from that runner. Refer to [GitHub's workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax).

The deployment job pulls approved image digests and updates the two services. Start and manage the optional tunnel and model profiles separately. Before release, pin third-party images and actions to reviewed digests, review dependency advisories and software licenses, back up the local database and test restoration. Keep a record of the previous image digests. To roll back, restore a compatible backup if required, set RQC_IMAGE and RQC_ASSISTANT_IMAGE to the previous digests and run Compose with --no-build. Exercise rollback and network-loss scenarios before enabling deployment.

## Pilot exit criteria

Secure the application host, credentials, rate limits, backup key escrow, data retention, session lifecycle, audit exports and access logging. Review site segregation and load requirements. Check physical cameras with a signed-off dataset across shifts, test critical escapes and reconcile every event. Verify cloud data residency, buyer acceptance tables, capabilities of the selected model and rights to commercial use. Require owner approval before production release.
