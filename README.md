# Ritanya QC Enterprise

**Ritanya AI Innovation Pvt Ltd** · Garment quality control · বাংলা / English / हिन्दी

## Licensed desktop edition

**Windows**-এ Electron ইনস্টলার চালান। **Linux**-এ আর্কাইভ খুলে `sh install.sh` চালান। প্রথমবার রিতান্যার স্বাক্ষরিত `.lic` ফাইল বেছে নিয়ে স্থানীয় অ্যাডমিনের নাম ও পাসওয়ার্ড দিন। অ্যাপ আবার চালু করে সাইন ইন করুন।

Installers include their own Electron and Node runtime. See [Desktop installation and licensing](docs/DESKTOP.md) for activation, backups, renewal, the Linux installer and native Windows, macOS and Linux builds. The separate browser evaluation launcher below uses its own database.

## চালু করুন

Windows-এ **Start Ritanya QC.cmd** ডাবল-ক্লিক করুন। ব্রাউজারে [ড্যাশবোর্ড](http://127.0.0.1:4183/) খুলবে। প্রথমবার বাংলা চালু থাকে। ওপরের গ্লোব থেকে ভাষা বদলান। ডেমোতে কোনো পাসওয়ার্ড লাগে না। ডেমো সংস্করণ শুধু স্থানীয় মূল্যায়নের জন্য।

1. **এআই ভিশন মনিটর → বিস্তারিত দেখুন → এআই পরীক্ষা চালান** দিয়ে নমুনা ছবির ফল তুলনা করুন। ছবির প্রথম দুই চিহ্ন ও শতকরা মান উদাহরণ। মডেল চালালে সম্ভাব্য অস্বাভাবিক অংশগুলো নম্বর দিয়ে দেখায়।
2. **নতুন পরিদর্শন → এআই ভিশন** থেকে নিজের ছবি দিন বা ক্যামেরায় তুলুন। একই আলো ও অবস্থানে তোলা অনুমোদিত ছবি দিলে তুলনা করা যাবে। ফল যাচাই করে অর্ডার, পোশাক, ত্রুটির সংখ্যা ও সিদ্ধান্ত সংরক্ষণ করুন।
3. **কিউসি চেকলিস্ট** দিয়ে ৮টি বিষয়ে পরীক্ষা নথিভুক্ত করুন। **AQL অডিট**-এ ক্রেতার প্ল্যান অনুযায়ী সীমা ও নমুনা লিখুন। দেওয়া সংখ্যা শুধুই উদাহরণ।
4. **ত্রুটি ব্যবস্থাপনা** থেকে সংশোধনের বিবরণ ও পুনঃপরীক্ষার প্রমাণ সংরক্ষণ করুন। মূল সিদ্ধান্ত অক্ষুণ্ণ থাকে।
5. **কিউসি সহকারী**-তে বাংলায় প্রশ্ন করুন। তথ্যসূত্র খুলে মিলিয়ে নিন। **পরিদর্শন লগ** থেকে ফিল্টার প্রয়োগ করে CSV নামান।

6. **ফ্যাক্টরি টুলস** থেকে AQL নমুনা ও গ্রহণসীমা দেখে **অডিট শুরু করুন**। ক্রেতার অনুমোদিত প্ল্যান মিলিয়ে প্ল্যান আইডি লিখুন। **বান্ডেল ও কিউআর** থেকে লেবেল প্রিন্ট করুন। চেকলিস্টে লেবেলের ছবি দিয়ে আইডি পড়া যায়। **রিপোর্ট ও বিশ্লেষণ**-এ ইনলাইন DHU দেখুন।

## Appearance

থিম বদলাতে ওপরের সূর্য বা চাঁদের চিহ্ন চাপুন। ডিভাইসের থিম অনুসরণ করতে **সেটিংস → থিম → সিস্টেম** বেছে নিন।

Use the sun or moon in the toolbar to switch themes. **Settings → Theme → System** follows the device appearance. The browser remembers your selection. Reports and printable QR labels retain a light background. The dashboard, Factory tools and inspection menu use AI-generated illustrations. These images are separate from inspection evidence.

## Scan ERP factory tools

Open [Factory tools](http://127.0.0.1:4184/#tools) in the service edition or [Factory tools on desktop](http://127.0.0.1:4183/#tools). The eight [Scan ERP open-source packages](https://scanerp.pro/tools/) run locally. See the [workflow and calculation guide](docs/SCANERP.md) for input units, audit limits, labels and package versions. The MIT notices are included in [THIRD-PARTY.txt](THIRD-PARTY.txt).

## Local evaluation

For the integrated Node.js and Spring Boot edition, run **Start Ritanya Services.cmd** with Node 24+ and Java 21+. The Windows archive includes the compiled assistant. Open [the integrated dashboard](http://127.0.0.1:4184/) when both services are ready. This mode stores evaluation records under `data/service-preview/`. Use one edition consistently for a pilot. Close it with Ctrl+C. The source package requires a Maven build in assistant/ for this launcher.

Use Node.js 24 or 26. The Windows launcher uses the current project directory, starts port 4183 and opens the default browser. A source-only copy downloads packages and builds once. The prebuilt Windows archive includes the runtime dependencies and frontend. Keep the console open while using the app. The desktop data store is under `data/`. An evaluation computer is a single trusted operator environment. Never put the evaluation service behind a public URL.

For development run these commands from the repository root.

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build
$env:PORT='4183'
npm.cmd start
```

The desktop app includes the screening model, inspection records, source retrieval and reports. The service launcher and Docker add the separate Spring Boot assistant. Each mode uses a separate database. Both factory names, dashboard history, annotated example photo and operator profile in evaluation mode are illustrative. The first save switches the app to stored records only. Re-enable the demo under Settings to include sample rows again.

## Container edition

Use Docker Desktop in Linux containers mode or Docker Engine with Compose. The first command makes a local service token without printing or overwriting it.

```sh
node ops/setup.mjs
docker compose up --build --detach --wait
node ops/smoke.mjs
docker compose ps
```

Open [Docker edition](http://127.0.0.1:4182). Only the Node server publishes a host port. Run `docker compose stop` to stop the project while preserving the volume. For an approved local Ollama model see the [operations guide](docs/OPERATIONS.md). The model server is optional. No model weights ship with this build.

## Deployment and verification

- [Operations, commercial licensing and integration instructions](docs/OPERATIONS.md)
- [Architecture, QC methodology and research](docs/ARCHITECTURE.md)
- [Draft licensing notice](LICENSE.md) and [third-party notices](THIRD-PARTY.txt)
- [CI and protected deployment workflow](.github/workflows/quality.yml)
- [ImageGen source and prompt](docs/asset.md)

Use an isolated pilot line for acceptance testing. Real customer license issuance, approved SOPs, physical camera calibration, production rollout and external services require the owner’s configuration. Keep decisions with authorised quality staff. No part of this application actuates a conveyor, stops a line, releases a shipment or certifies regulatory compliance.
