---
title: फ़ाइल ट्रांसफ़र
slug: फ़ाइल-ट्रांसफ़र
category: enterprise-integration
kind: pattern
summary: एप्लिकेशन को एकीकृत करें, एक को एक सहमत फ़ॉर्मेट और स्थान में फ़ाइलें लिखवाकर जिन्हें दूसरा अपने कार्यक्रम पर पढ़ता और संसाधित करता है।
aliases:
  - फ़ाइल ट्रांसफ़र
  - फ़ाइल-आधारित एकीकरण
  - batch फ़ाइल आदान-प्रदान
  - File Transfer
  - File-Based Integration
  - Batch File Exchange
tags:
  - integration-styles
  - batch
  - eip
  - data-exchange
related:
  - साझा-डेटाबेस
  - रिमोट-प्रोसीजर-इनवोकेशन
  - मैसेजिंग
  - क्लेम-चेक
  - आइडेम्पोटेंट-रिसीवर
  - कैनोनिकल-डेटा-मॉडल
  - पोलिंग-कंज़्यूमर
  - मैसेज-ट्रांसलेटर
---
# फ़ाइल ट्रांसफ़र

## सारांश

File Transfer दो एप्लिकेशन को फ़ाइलों के ज़रिए जोड़ता है। उत्पादक अपना डेटा एक ऐसे फ़ॉर्मेट में एक फ़ाइल में लिखता है जिस पर दोनों पक्ष सहमत हैं, उसे एक साझा स्थान में डालता है, और अपने काम पर लौट जाता है; उपभोक्ता बाद में फ़ाइल उठाता है और import करता है। यह *Enterprise Integration Patterns* में चार एकीकरण शैलियों में सबसे पुरानी और सबसे सार्वभौमिक है, और यह उसकी प्रतिष्ठा के सुझाव से अधिक बार सही उत्तर बनी रहती है।

## अन्य नाम

फ़ाइल-आधारित एकीकरण, batch फ़ाइल आदान-प्रदान, एक “file drop”, या एक “flat-file इंटरफ़ेस”। business-to-business काम में वही विचार [electronic data interchange](https://en.wikipedia.org/wiki/Electronic_data_interchange) (EDI) के नाम से यात्रा करता है जब फ़ाइल फ़ॉर्मेट ANSI X12 या UN/EDIFACT जैसा एक मानक हो।

## उद्देश्य

अलग प्लेटफ़ॉर्म पर, अलग भाषाओं में, अलग टीमों या कंपनियों द्वारा बनाए एप्लिकेशन को एक फ़ाइल फ़ॉर्मेट, एक स्थान, और एक कार्यक्रम के अलावा एक-दूसरे के बारे में कुछ जाने बिना डेटा साझा करने दें।

## समस्या

आपका ई-कॉमर्स प्लेटफ़ॉर्म पूरे दिन ऑर्डर लेता है। एक तृतीय-पक्ष गोदाम, एक दूसरी कंपनी द्वारा ऐसे सिस्टम पर चलाया जाता है जिसे आप कभी नहीं देखेंगे, उन्हें ship करता है। गोदाम का सॉफ़्टवेयर एक दशक पुराना है, एक रात्रि import चलाता है, और उसका विक्रेता ठीक एक एकीकरण विकल्प देता है: “रात 2 बजे से पहले हमारे SFTP फ़ोल्डर में एक CSV रखो और हम अगली सुबह ship करेंगे।”

आप एक API के लिए तर्क कर सकते हैं। विक्रेता इस वर्ष एक नहीं बनाएगा। आप उनके डेटाबेस तक पहुँच माँग सकते हैं। वे हँसेंगे। दोनों पक्ष जो *कर सकते* हैं, उन टूल के साथ जो उनके पास पहले से हैं, वह है फ़ाइलें पढ़ना और लिखना। हर ऑपरेटिंग सिस्टम, हर भाषा, और हर पैकेज्ड एप्लिकेशन जानता है कि यह कैसे करना है।

एकीकरण को फिर भी विश्वसनीय रूप से काम करना है। गोदाम को कभी आधी फ़ाइल import नहीं करनी चाहिए क्योंकि आपका export अभी भी उसे लिख रहा था। उसे कभी एक ही ऑर्डर दो बार ship नहीं करना चाहिए क्योंकि एक फ़ाइल दो बार उठाई गई। और जब एक ऑर्डर लापता हो, तो किसी को बताने में सक्षम होना चाहिए कि वह किस फ़ाइल में था, क्या वह फ़ाइल पहुँची, और क्या वह पूर्ण थी।

## संदर्भ और प्रभावी कारक

- **विषमता।** एप्लिकेशन कोई runtime, भाषा, या विक्रेता साझा नहीं करते। फ़ाइलें सबसे निचला आम हर हैं।
- **स्वतंत्रता।** हर पक्ष अपने आंतरिक भाग स्वतंत्र रूप से बदलना चाहता है। एक फ़ाइल फ़ॉर्मेट एक संकीर्ण, स्पष्ट contract है जो बाकी सब छिपाता है।
- **अलग लय।** उत्पादक वास्तविक समय में काम करता है; उपभोक्ता रात में एक बार चल सकता है। किसी को भी दूसरे की प्रतीक्षा नहीं करनी चाहिए।
- **संगठनात्मक सीमाएँ।** कंपनियों के पार, [SFTP](https://en.wikipedia.org/wiki/SSH_File_Transfer_Protocol) पर एक file drop अक्सर एकमात्र चैनल है जिसे सुरक्षा और क़ानूनी टीमें जल्दी स्वीकृत करेंगी।
- **मात्रा।** दस लाख पंक्तियों को ले जाना एक संपीड़ित फ़ाइल के रूप में सस्ता और दस लाख नेटवर्क कॉल के रूप में महँगा है।
- **ताज़गी।** दिन में एक बार चलने वाला डेटा पहुँचने पर एक दिन तक पुराना है। कुछ बिज़नेस प्रक्रियाएँ इसे सहन करती हैं; कई नहीं।
- **परिचालन नाज़ुकता।** फ़ाइलें आंशिक, डुप्लिकेट, ग़लत नाम वाली, देर से, या चुपचाप छोड़ी गई हो सकती हैं। कोई भी plumbing आपको नहीं बताती; आपको वे जाँचें स्वयं बनानी होंगी।

## समाधान

एक फ़ाइल फ़ॉर्मेट, एक नामकरण परिपाटी, एक स्थान, और एक कार्यक्रम पर सहमत हों। उत्पादक अपना डेटा एक फ़ाइल में export करता है और उसे स्थान पर प्रकाशित करता है; उपभोक्ता नई फ़ाइलें खोजता है, उन्हें सत्यापित करता है, import करता है, और दर्ज करता है कि उसने ऐसा किया। हर एप्लिकेशन अपने आंतरिक मॉडल और साझा फ़ाइल फ़ॉर्मेट के बीच रूपांतरण करता है, इसलिए किसी को भी दूसरे के आंतरिक भाग जानने की ज़रूरत नहीं।

प्रतिभागी हैं:

- **उत्पादक (exporter)**: अपने संग्रहण से डेटा निकालता है और सहमत फ़ॉर्मेट में लिखता है।
- **फ़ाइल फ़ॉर्मेट**: अनुबंध। इसके उदाहरण हैं [अल्पविराम-पृथक मान](https://en.wikipedia.org/wiki/Comma-separated_values) (CSV), निश्चित-चौड़ाई वाले रिकॉर्ड, XML, JSON Lines, Parquet, या कोई उद्योग मानक। इसका विनिर्देश ही एकीकरण की API है।
- **साझा स्थान**: एक नेटवर्क share पर एक directory, एक SFTP सर्वर, या एक object storage bucket।
- **Manifest या trailer**: metadata जो उपभोक्ता को बताता है कि फ़ाइल पूर्ण और अक्षुण्ण है: रिकॉर्ड गिनती, [checksum](https://en.wikipedia.org/wiki/Checksum), batch आइडेंटिफ़ायर, और निर्माण समय।
- **उपभोक्ता (importer)**: फ़ाइलें खोजता है, उन्हें सत्यापित करता है, उन्हें अपने मॉडल में बदलता है, और ट्रैक करता है कि उसने किन फ़ाइलों को संसाधित किया।

File Transfer को बनाने या बिगाड़ने वाले निर्णय फ़ॉर्मेट के बारे में नहीं। वे *पूर्णता* (उपभोक्ता कैसे जानता है कि फ़ाइल पूरी हो गई?), *पहचान* (वह कैसे जानता है कि उसने यह फ़ाइल पहले देखी है?), और *स्वामित्व* (कौन फ़ाइलें डिलीट या archive करता है, और कब?) के बारे में हैं।

## संरचना

```mermaid
sequenceDiagram
    participant P as Producer (order service)
    participant S as Shared location (SFTP or bucket)
    participant C as Consumer (warehouse import)
    P->>P: Export orders to temp file
    P->>S: Upload orders-2026-12-10.csv.part
    P->>S: Rename to orders-2026-12-10.csv
    P->>S: Write orders-2026-12-10.manifest.json
    Note over C: Nightly schedule fires
    C->>S: List *.manifest.json
    C->>S: Read data file, verify count and checksum
    C->>C: Import rows idempotently
    C->>S: Move files to archive/
```

उत्पादक एक अस्थायी नाम पर लिखता है और केवल तब नाम बदलता है जब फ़ाइल पूरी हो, क्योंकि एक फ़ाइल सिस्टम के भीतर एक rename [परमाणु](https://en.wikipedia.org/wiki/Atomicity_(database_systems)) है जबकि एक लंबा लेखन नहीं। यह manifest अंत में लिखता है, इसलिए manifest की उपस्थिति का मतलब है “डेटा फ़ाइल तैयार है”। उपभोक्ता केवल manifests खोजता है, डेटा फ़ाइल को उनके विरुद्ध जाँचता है, import करता है, और archive करता है। सत्यापन में विफल होने वाली फ़ाइल import होने या चुपचाप गिराए जाने के बजाय एक इंसान के निरीक्षण के लिए एक quarantine फ़ोल्डर में जाती है।

## उदाहरण

नीचे का exporter एक दिन के ऑर्डर CSV के रूप में लिखता है, फिर पंक्ति गिनती और एक SHA-256 checksum वाला एक manifest प्रकाशित करता है। importer केवल उन फ़ाइलों को संसाधित करता है जिनका एक manifest है, उन्हें सत्यापित करता है, उन batches को छोड़ता है जिन्हें वह पहले import कर चुका, और जो संभाला उसे archive करता है।

```typescript
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

interface OrderLine {
  orderId: string;
  sku: string;
  quantity: number;
  shipToPostalCode: string;
}

interface Manifest {
  batchId: string;
  dataFile: string;
  recordCount: number;
  sha256: string;
  createdAt: string;
  formatVersion: 2;
}

const HEADER = ["order_id", "sku", "quantity", "ship_to_postal_code"];

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function sha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export async function exportOrders(outboxDir: string, businessDate: string, lines: OrderLine[]): Promise<Manifest> {
  const batchId = `orders-${businessDate}`;
  const dataFile = `${batchId}.csv`;
  const rows = lines.map((l) => [l.orderId, l.sku, l.quantity, l.shipToPostalCode].map(csvField).join(","));
  const content = [HEADER.join(","), ...rows].join("\r\n") + "\r\n";

  // Write under a temporary name, then rename: readers never see a half-written file.
  const tmp = path.join(outboxDir, `${dataFile}.part`);
  await writeFile(tmp, content, "utf8");
  await rename(tmp, path.join(outboxDir, dataFile));

  const manifest: Manifest = {
    batchId,
    dataFile,
    recordCount: lines.length,
    sha256: sha256(content),
    createdAt: new Date().toISOString(),
    formatVersion: 2,
  };
  // The manifest goes last: its presence is the "ready" signal.
  const manifestTmp = path.join(outboxDir, `${batchId}.manifest.json.part`);
  await writeFile(manifestTmp, JSON.stringify(manifest, null, 2), "utf8");
  await rename(manifestTmp, path.join(outboxDir, `${batchId}.manifest.json`));
  return manifest;
}

export interface ImportLedger {
  hasImported(batchId: string): Promise<boolean>;
  recordImport(batchId: string, lines: OrderLine[]): Promise<void>; // one transaction
}

function parseCsv(content: string): OrderLine[] {
  const [header, ...rows] = content.trimEnd().split("\r\n");
  if (header !== HEADER.join(",")) throw new Error(`unexpected header: ${header}`);
  // This format never quotes fields that the warehouse reads; a full CSV parser handles the general case.
  return rows.map((row, i) => {
    const [orderId, sku, quantity, shipToPostalCode] = row.split(",");
    const qty = Number(quantity);
    if (!orderId || !sku || !shipToPostalCode || !Number.isInteger(qty) || qty <= 0) {
      throw new Error(`invalid row ${i + 2}: ${row}`);
    }
    return { orderId, sku, quantity: qty, shipToPostalCode };
  });
}

export async function importPendingBatches(inboxDir: string, ledger: ImportLedger): Promise<string[]> {
  const archiveDir = path.join(inboxDir, "archive");
  const quarantineDir = path.join(inboxDir, "quarantine");
  await Promise.all([mkdir(archiveDir, { recursive: true }), mkdir(quarantineDir, { recursive: true })]);

  const imported: string[] = [];
  const manifests = (await readdir(inboxDir)).filter((f) => f.endsWith(".manifest.json")).sort();

  for (const manifestName of manifests) {
    const manifest = JSON.parse(await readFile(path.join(inboxDir, manifestName), "utf8")) as Manifest;
    const dataPath = path.join(inboxDir, manifest.dataFile);
    const move = async (dir: string) => {
      await rename(dataPath, path.join(dir, manifest.dataFile));
      await rename(path.join(inboxDir, manifestName), path.join(dir, manifestName));
    };

    if (await ledger.hasImported(manifest.batchId)) {
      await move(archiveDir); // a redelivered file: harmless, just tidy up
      continue;
    }
    try {
      const content = await readFile(dataPath, "utf8");
      if (sha256(content) !== manifest.sha256) throw new Error("checksum mismatch");
      const lines = parseCsv(content);
      if (lines.length !== manifest.recordCount) {
        throw new Error(`expected ${manifest.recordCount} records, found ${lines.length}`);
      }
      await ledger.recordImport(manifest.batchId, lines);
      await move(archiveDir);
      imported.push(manifest.batchId);
    } catch (error) {
      console.error(`batch ${manifest.batchId} quarantined:`, error);
      await move(quarantineDir);
    }
  }
  return imported;
}
```

हर पक्ष पर एक scheduler इन फ़ंक्शनों को कॉल करता है। उत्पादक पर, बिज़नेस दिन बंद होने के बाद एक जॉब चलता है:

```typescript
const lines = await loadShippableOrderLines("2026-12-10");
const manifest = await exportOrders("/srv/outbox/warehouse", "2026-12-10", lines);
console.info(`exported ${manifest.recordCount} lines as ${manifest.batchId}`);
// An SFTP sync job then copies the outbox to the warehouse, data file first, manifest last.

declare function loadShippableOrderLines(businessDate: string): Promise<OrderLine[]>;
```

तीन विवरण विश्वसनीयता ढोते हैं। rename प्रकाशन को परमाणु बनाता है। manifest पूर्णता को जाँचने योग्य बनाता है तब भी जब परिवहन (SFTP, एक sync टूल, एक USB stick वाला इंसान) इसकी गारंटी नहीं दे सकता। और `batchId` से keyed बहीखाता import को [idempotent](https://en.wikipedia.org/wiki/Idempotence) बनाता है, इसलिए दो बार पहुँचाई गई फ़ाइल एक बार import होती है। बहीखाते को batch को import की गई पंक्तियों वाले उसी डेटाबेस ट्रांज़ैक्शन में दर्ज करना होगा, वरना दोनों के बीच एक crash डुप्लिकेट फिर से लाता है।

## कब उपयोग करें

- दूसरा पक्ष केवल फ़ाइलों का आदान-प्रदान कर सकता है: एक legacy सिस्टम, एक पैकेज्ड एप्लिकेशन, एक भागीदार का batch इंटरफ़ेस, या एक नियामक का रिपोर्टिंग फ़ॉर्मेट।
- आप एक संगठनात्मक सीमा पार कर रहे हैं जहाँ SFTP या एक object storage bucket स्वीकृत चैनल है।
- डेटा स्वाभाविक रूप से एक batch है (दिन के अंत के निपटान, वेतन रन, मूल्य सूचियाँ, रात्रि इन्वेंटरी snapshots) और बिज़नेस घंटों की latency स्वीकार करता है।
- मात्राएँ इतनी बड़ी हैं कि bulk स्थानांतरण रिकॉर्ड-दर-रिकॉर्ड कॉल को कई गुना हराता है।
- आप एक एनालिटिक्स पाइपलाइन या data lake को भर रहे हैं, जहाँ columnar फ़ॉर्मेट में फ़ाइलें काम की मूल इकाई हैं।

## कब उपयोग न करें

- बिज़नेस को सेकंडों या मिनटों में डेटा चाहिए: एक प्रोडक्ट पेज पर स्टॉक स्तर, भुगतान प्राधिकरण, धोखाधड़ी जाँचें। [मैसेजिंग](../मैसेजिंग/) या [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/) उपयोग करें।
- दोनों एप्लिकेशन को एक ही क्षण में एक ही डेटा पर सहमत होना है, उदाहरण के लिए दो सिस्टम जिन्हें दोनों को अंतिम आइटम नहीं बेचना चाहिए। उसके लिए सत्य का एक अकेला स्रोत चाहिए, जैसे एक [साझा डेटाबेस](../साझा-डेटाबेस/) या स्वामी सर्विस को एक कॉल।
- आप दोनों पक्षों को नियंत्रित करते हैं और वे पहले से एक संदेश broker साझा करते हैं। उसे उपयोग करने से बचने के लिए फ़ाइलें लिखना बेकार में scheduling, सफ़ाई, और monitoring जोड़ता है।
- डेटा छोटे, स्वतंत्र बदलावों की एक धारा है। उन्हें फ़ाइलों में batch करना latency जोड़ता है और एक ख़राब रिकॉर्ड को एक ख़राब फ़ाइल में बदल देता है।
- payloads बड़े हैं लेकिन बातचीत सूक्ष्म है। बड़े हिस्से को संग्रहण में रखें और इसके बजाय [क्लेम चेक](../क्लेम-चेक/) से एक संदर्भ पास करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लगभग किसी भी प्लेटफ़ॉर्म, भाषा, या पैकेज्ड प्रोडक्ट के साथ काम करता है | latency कार्यक्रम से सीमित है, अक्सर घंटे |
| न्यूनतम coupling: केवल फ़ाइल फ़ॉर्मेट और स्थान साझा हैं | रनों के बीच डेटा sync से बाहर बहता है |
| bulk मात्रा के लिए कुशल; फ़ाइलें अच्छी तरह संपीड़ित और stream होती हैं | पूर्णता, दोहराव, और क्रम आपकी समस्या हैं |
| ऑडिट के लिए निरीक्षण, फिर से चलाना, और archive करना आसान | विफलताएँ देर से खोजी जाती हैं, अक्सर एक बिज़नेस उपयोगकर्ता द्वारा |
| हर पक्ष अपने कार्यक्रम पर चलता है और ऑफ़लाइन हो सकता है | नामकरण, सफ़ाई, और प्रतिधारण परिपाटियों को शासन चाहिए |
| कंपनियों के पार और विनियमित आदान-प्रदान के लिए स्वाभाविक फ़िट | स्कीमा बदलावों को समन्वित releases या वर्ज़न किए फ़ॉर्मेट चाहिए |

केंद्रीय तनाव decoupling और ताज़गी के बीच है। File Transfer आपको चार एकीकरण शैलियों में सबसे ढीली coupling देता है: दोनों एप्लिकेशन एक फ़ॉर्मेट के अलावा कुछ साझा नहीं करते, और कोई भी दूसरे को पता चले बिना घंटों बंद रह सकता है। क़ीमत यह है कि सिस्टम रनों के बीच दुनिया के बारे में असहमत हैं, और आप समस्याएँ केवल तब खोजते हैं जब अगली फ़ाइल देर से या ग़लत हो। आप अंतराल छोटा कर सकते हैं (प्रति घंटा फ़ाइलें, फिर हर पाँच मिनट) लेकिन उस रास्ते पर कहीं आप एक धीमा, हाथ से बना messaging सिस्टम बना रहे हैं, और असली [मैसेजिंग](../मैसेजिंग/) बेहतर टूल बन जाता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पूर्णता का स्पष्ट संकेत दें।** अस्थायी नाम और rename, एक manifest या “done” marker फ़ाइल, या गिनती वाला एक trailer रिकॉर्ड उपयोग करें। कभी “फ़ाइल का बढ़ना रुक गया” पर निर्भर न रहें।
- **imports को idempotent बनाएँ।** संसाधित batch आइडेंटिफ़ायर को उपभोक्ता के डेटाबेस में, import किए डेटा वाले उसी ट्रांज़ैक्शन में दर्ज करें। यह एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) का फ़ाइल-दुनिया संस्करण है।
- **फ़ॉर्मेट का वर्ज़न रखें।** manifest या header पंक्ति में एक फ़ॉर्मेट वर्ज़न शामिल करें, और एक migration के दौरान उपभोक्ता को वर्तमान और पिछले वर्ज़न स्वीकार करने दें।
- **फ़ॉर्मेट को सटीक रूप से निर्दिष्ट करें।** “CSV” एक विनिर्देश नहीं। encoding, delimiter, quoting नियम, पंक्ति अंत, तिथि और दशमलव फ़ॉर्मेट, और समय क्षेत्र लिखें। [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) CSV के लिए एक उपयोगी आधार रेखा है।
- **जब संभव हो पूर्ण snapshots को प्राथमिकता दें।** हर रात एक पूर्ण snapshot स्व-उपचारी है; delta फ़ाइलों की एक धारा हमेशा के लिए टूट जाती है अगर एक delta खो जाए। deltas को क्रम संख्याएँ और अंतराल पहचान चाहिए।
- **quarantine करें, गिराएँ नहीं।** अमान्य फ़ाइलों को अलग हटाएँ, सचेत करें, और निदान के लिए रखें।
- **अनुपस्थिति की निगरानी करें।** सबसे आम विफलता एक फ़ाइल है जो कभी नहीं पहुँचती। तब सचेत करें जब अपेक्षित फ़ाइल देर से हो, केवल तब नहीं जब प्रसंस्करण विफल हो।
- **इवेंट-चालित उठाव।** object storage एक उपभोक्ता को सूचित कर सकता है जब एक फ़ाइल आती है (उदाहरण के लिए Amazon S3 event notifications), जो फ़ाइल contract रखते हुए polling देरी हटाता है।
- **टेस्टिंग।** golden फ़ाइलों का एक समूह रखें, विकृत वालों सहित, और continuous integration में importer को उनके विरुद्ध चलाएँ।

## ज्ञात उपयोग

- खुदरा विक्रेताओं और आपूर्तिकर्ताओं के बीच EDI आदान-प्रदान, SFTP या AS2 ([RFC 4130](https://www.rfc-editor.org/rfc/rfc4130)) पर भेजे ANSI X12 या UN/EDIFACT दस्तावेज़ उपयोग करते हुए।
- US Automated Clearing House नेटवर्क, जो भुगतानों को Nacha फ़ॉर्मेट में batch फ़ाइलों के रूप में ले जाता है।
- कंपनियों और उनके सेवा प्रदाताओं के बीच वेतन, लाभ, और बैंकिंग विवरण feeds।
- data lake ingestion, जहाँ upstream सिस्टम downstream jobs के लिए object storage में Parquet या CSV फ़ाइलें रखते हैं।
- एकीकरण फ़्रेमवर्क यह शैली सीधे देते हैं, उदाहरण के लिए Apache Camel के File और FTP घटक और Spring Batch के फ़ाइल readers और writers।

## संबंधित पैटर्न

- [साझा डेटाबेस](../साझा-डेटाबेस/): वह एकीकरण शैली जो फ़ाइल decoupling को एक अकेले, हमेशा-सुसंगत संग्रहण के बदले देती है।
- [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/): उस स्थिति की शैली जब एक एप्लिकेशन को दूसरे से अभी कार्य करवाना और उत्तर चाहिए।
- [मैसेजिंग](../मैसेजिंग/): वह शैली जो डेटा की छोटी इकाइयों को जल्दी और विश्वसनीय रूप से ले जाते हुए File Transfer का decoupling रखती है।
- [क्लेम चेक](../क्लेम-चेक/): messaging को संग्रहीत फ़ाइलों से जोड़ता है, एक बड़े payload के बजाय एक संदर्भ पास करते हुए।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): वह तकनीक जो बार-बार फ़ाइल डिलीवरी को सुरक्षित बनाती है।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): एक निर्धारित import जॉब का उपभोक्ता-पक्ष व्यवहार।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): हर एप्लिकेशन के मॉडल और साझा फ़ॉर्मेट के बीच रूपांतरण।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): एक साझा फ़ॉर्मेट जो कई फ़ाइल इंटरफ़ेस को हर एक को अपना आविष्कार करने से रोकता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। पैटर्न और चार एकीकरण शैलियों का स्रोत। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “File Transfer”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/FileTransferIntegration.html>
- Gregor Hohpe और Bobby Woolf, “Integration Styles”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IntegrationStylesIntro.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। batch processing पर अध्याय बड़े पैमाने पर फ़ाइल-आधारित डेटा प्रवाह कवर करता है। <https://dataintensive.net/>
- Y. Shafranovich, “Common Format and MIME Type for Comma-Separated Values (CSV) Files”, RFC 4180, 2005। <https://www.rfc-editor.org/rfc/rfc4180>
- D. Moberg और R. Drummond, “MIME-Based Secure Peer-to-Peer Business Data Interchange Using HTTP, Applicability Statement 2 (AS2)”, RFC 4130, 2005। <https://www.rfc-editor.org/rfc/rfc4130>
- Apache Camel दस्तावेज़ीकरण, “File” घटक। <https://camel.apache.org/components/latest/file-component.html>
- Spring Batch प्रोजेक्ट दस्तावेज़ीकरण। <https://spring.io/projects/spring-batch>
- Wikipedia, “Managed file transfer”। <https://en.wikipedia.org/wiki/Managed_file_transfer>
