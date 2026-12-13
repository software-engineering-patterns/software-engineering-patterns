---
title: आर्किटेक्चर डिसीज़न रिकॉर्ड
slug: आर्किटेक्चर-डिसीज़न-रिकॉर्ड
category: organizational
kind: pattern
summary: एक छोटा, क्रमांकित, अपरिवर्तनीय दस्तावेज़ जो एक महत्वपूर्ण architectural निर्णय को उसके संदर्भ और परिणामों के साथ दर्ज करता है।
aliases:
  - आर्किटेक्चर निर्णय रिकॉर्ड
  - एडीआर
  - हल्का आर्किटेक्चर निर्णय रिकॉर्ड
  - निर्णय लॉग
  - Architecture Decision Record
  - ADR
  - Lightweight Architecture Decision Record
  - Decision Log
tags:
  - architecture
  - documentation
  - decision-making
  - knowledge-sharing
related:
  - रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया
  - आर्किटेक्चर-फ़िटनेस-फ़ंक्शन
  - आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है
  - कोड-रिव्यू
  - कॉनवे-का-नियम
  - लावा-फ़्लो
  - एनालिसिस-पैरालिसिस
---
# आर्किटेक्चर डिसीज़न रिकॉर्ड

## सारांश

एक Architecture Decision Record (ADR) एक छोटी text file है जो एक architecturally महत्वपूर्ण निर्णय पकड़ती है: वह संदर्भ जिसने इसे मजबूर किया, लिया गया विकल्प, और उसके बाद आने वाले परिणाम। ADRs क्रमांकित होते हैं, कोड के बगल में version control में रखे जाते हैं, और स्वीकार होने के बाद कभी फिर से नहीं लिखे जाते; इसके बजाय एक बाद का निर्णय पहले वाले का स्थान लेता है। साथ में वे एक निर्णय log बनाते हैं जो समझाता है कि सिस्टम ऐसा क्यों दिखता है।

## अन्य नाम

एडीआर (ADR), हल्का आर्किटेक्चर निर्णय रिकॉर्ड (Lightweight Architecture Decision Record), निर्णय लॉग (Decision Log, संग्रह के लिए)। Michael Nygard ने अपनी 2011 की post “Documenting Architecture Decisions” में प्रारूप का नाम दिया।

## उद्देश्य

महत्वपूर्ण डिज़ाइन विकल्पों के पीछे का तर्क संरक्षित करें ताकि भविष्य के developers उन्हें समझ सकें, उनका सम्मान कर सकें, या जानबूझकर उन पर पुनर्विचार कर सकें, बिना उस व्यक्ति की याददाश्त पर निर्भर हुए जो संयोग से कमरे में था।

## समस्या

एक payments टीम में एक नया engineer, Sam, शामिल होता है। अपने पहले सप्ताह में Sam नोटिस करता है कि ledger सर्विस एक balance column अद्यतन करने के बजाय हर balance बदलाव को एक append-only event के रूप में लिखती है। यह अति-जटिल लगता है। वह यह भी पाता है कि सर्विस fraud सिस्टम से एक message queue पर बात करती है, भले ही एक तुल्यकालिक HTTP call सरल होती, और कि सभी मौद्रिक राशियाँ decimals के बजाय छोटी इकाइयों में integers हैं।

Sam एक ऐसे विकल्प का सामना करता है जिसका सामना एक पुराने codebase पर हर developer करता है। वह इन निर्णयों को अंधाधुंध स्वीकार कर सकता है, जिसका मतलब है कि वह नहीं बता सकता कि वे कब सही होना बंद करते हैं। या वह उन्हें बदल सकता है, जो किसी ऐसी चीज़ को पूर्ववत करने का जोखिम है जो एक ऐसे कारण से की गई थी जिसे किसी ने लिखा नहीं। वह इधर-उधर पूछता है। event sourcing चुनने वाला व्यक्ति दो साल पहले चला गया। किसी को “एक audit वाली बात” याद है। fraud integration के बारे में wiki पृष्ठ एक ऐसे डिज़ाइन का वर्णन करता है जिसे launch से पहले छोड़ दिया गया था।

टीम एक अपरिवर्तनीय audit trail के लिए एक नियामक आवश्यकता को फिर से खोजने में एक सप्ताह बिताती है जिसे मूल डिज़ाइन ने पूरी तरह संभाला था। निर्णयों में कुछ भी ग़लत नहीं था। जो लापता था वह उनका तर्क था, कोड के निकट, एक ऐसे रूप में पकड़ा गया जो टिकता।

## संदर्भ और प्रभावी कारक

- **निर्णय अपने निर्माताओं से अधिक जीते हैं।** लोग टीमें बदलते हैं; जो कोड उन्होंने आकार दिया वह रहता है।
- **संदर्भ ही एक निर्णय को सही बनाता है।** एक ही विकल्प बाधाओं के एक समूह के तहत बुद्धिमान और दूसरे के तहत मूर्खतापूर्ण हो सकता है, इसलिए बाधाओं को इसके साथ दर्ज करना होगा।
- **बड़े दस्तावेज़ सड़ते हैं।** व्यापक architecture दस्तावेज़ लिखने में महँगे हैं और शायद ही कभी अद्यतन रखे जाते हैं।
- **developers कोड पढ़ते हैं, wikis नहीं।** कोड से दूर संग्रहीत दस्तावेज़ीकरण देर से खोजा जाता है या बिल्कुल नहीं।
- **निर्णय बदलते हैं।** आपको इतिहास मिटाए बिना उन्हें संशोधित करने का एक तरीका चाहिए।
- **लिखने में समय लगता है।** एक प्रारूप जो भारी लगता है दबाव में छोड़ दिया जाएगा।

## समाधान

हर [architecturally महत्वपूर्ण निर्णय](https://en.wikipedia.org/wiki/Architectural_decision) के लिए, एक छोटी markdown file लिखें और इसे repository में commit करें, आमतौर पर `docs/adr/` या `docs/decisions/` में। files को क्रमिक रूप से क्रमांकित करें। Nygard के मूल template के पाँच भाग हैं:

- **शीर्षक**: एक छोटा संज्ञा वाक्यांश, जैसे “ledger के लिए event sourcing उपयोग करें”।
- **स्थिति**: प्रस्तावित, स्वीकृत, पदावनत, या प्रतिस्थापित (प्रतिस्थापित करने वाले record के link के साथ)।
- **संदर्भ**: कार्य में बल, जिसमें तकनीकी, नियामक, और संगठनात्मक बाधाएँ शामिल हैं, तटस्थ रूप से लिखे गए।
- **निर्णय**: टीम क्या करेगी, कर्तृवाच्य में (“हम ... करेंगे”)।
- **परिणाम**: परिणामस्वरूप क्या आसान और कठिन होता है, नकारात्मक पक्षों सहित।

एक बार record स्वीकार होने पर, इसे अपरिवर्तनीय मानें। अगर निर्णय बदलता है, तो एक नया ADR लिखें जो पुराने का स्थान लेता है, और केवल पुराने की स्थिति पंक्ति अद्यतन करें। संग्रह तब एक जहाज़ के log जैसा पढ़ता है: आप पता लगा सकते हैं कि architecture कैसे और क्यों विकसित हुआ।

प्रतिभागी हैं:

- **निर्णय record**: प्रति निर्णय एक file, कुछ मिनटों में पढ़ने लायक छोटी।
- **निर्णय log**: क्रमांकित संग्रह, आमतौर पर एक सूचकांक के साथ।
- **लेखक**: निर्णय प्रस्तावित करने वाला व्यक्ति या जोड़ी; अक्सर जो भी काम कर रहा है, केवल एक architect नहीं।
- **समीक्षक**: प्रभावित लोग, जो उसी [कोड रिव्यू](../कोड-रिव्यू/) प्रवाह के ज़रिए टिप्पणी करते हैं जो टीम कोड के लिए उपयोग करती है।

कई templates Nygard के मूल से विकसित हुए हैं। MADR (Markdown Any Decision Records) विचार किए गए स्पष्ट विकल्प और निर्णय चालक जोड़ता है। अन्य एक तारीख, निर्णायक, और संबंधित records के links जोड़ते हैं। एक चुनें और इसे छोटा रखें।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Proposed: author opens pull request
    Proposed --> Accepted: reviewers agree, PR merged
    Proposed --> Rejected: team declines
    Accepted --> Deprecated: no longer relevant
    Accepted --> Superseded: newer ADR replaces it
    Superseded --> [*]
    Deprecated --> [*]
    Rejected --> [*]
```

एक ADR एक pull request में एक प्रस्ताव के रूप में शुरू होता है। इसे स्थिति Accepted के साथ merge करना इसे record का हिस्सा बनाता है। बाद में, एक नया ADR इसका स्थान ले सकता है; पुराना जगह पर रहता है, Superseded चिह्नित और आगे link करता हुआ। अस्वीकृत प्रस्ताव भी रखने लायक हैं, क्योंकि वे बार-बार आने वाले प्रश्न “क्या किसी ने X पर विचार किया?” का उत्तर देते हैं।

## उदाहरण

एक सामान्य record ऐसा दिखता है:

```markdown
# 7. Store monetary amounts as integer minor units

Date: 2026-03-04

## Status

Accepted

## Context

We handle EUR, USD, and JPY. Floating-point arithmetic produced rounding
errors in refund calculations (incident 2026-02-17). Our database and
the card processor both accept integer minor units.

## Decision

We will represent every monetary amount as an integer number of minor
units plus an ISO 4217 currency code. We will not use floating-point
types for money anywhere in the ledger or its APIs.

## Consequences

Arithmetic is exact. Each currency's minor-unit exponent must be known
(JPY has none). Display code must format amounts explicitly. Existing
API clients sending decimals need a migration window.
```

टीमें आमतौर पर छोटा tooling जोड़ती हैं ताकि records बनाना और प्रतिस्थापित करना तुच्छ हो। यह TypeScript command-line उपकरण अगला क्रमांकित ADR बनाता है और एक पुराने को प्रतिस्थापित चिह्नित करता है, दोनों दिशाओं में links रखते हुए।

```typescript
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const ADR_DIR = "docs/adr";

interface AdrFile {
  number: number;
  fileName: string;
}

function slugify(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function listAdrs(): Promise<AdrFile[]> {
  await mkdir(ADR_DIR, { recursive: true });
  const names = await readdir(ADR_DIR);
  return names
    .map((fileName) => ({ fileName, match: /^(\d{4})-.*\.md$/.exec(fileName) }))
    .filter((f): f is { fileName: string; match: RegExpExecArray } => f.match !== null)
    .map(({ fileName, match }) => ({ number: Number(match[1]), fileName }))
    .sort((a, b) => a.number - b.number);
}

function template(n: number, title: string, supersedes?: AdrFile): string {
  const today = new Date().toISOString().slice(0, 10);
  const link = supersedes ? `\n\nSupersedes [ADR ${supersedes.number}](${supersedes.fileName})` : "";
  return [
    `# ${n}. ${title}`,
    `Date: ${today}`,
    `## Status\n\nProposed${link}`,
    "## Context\n\nTODO: the forces at play.",
    "## Decision\n\nWe will ...",
    "## Consequences\n\nTODO: what becomes easier and harder.",
  ].join("\n\n") + "\n";
}

async function markSuperseded(old: AdrFile, replacement: AdrFile): Promise<void> {
  const file = path.join(ADR_DIR, old.fileName);
  const text = await readFile(file, "utf8");
  const updated = text.replace(
    /## Status\n\n[^\n]+/,
    `## Status\n\nSuperseded by [ADR ${replacement.number}](${replacement.fileName})`,
  );
  if (updated === text) throw new Error(`No status section found in ${old.fileName}`);
  await writeFile(file, updated);
}

export async function newAdr(title: string, supersedesNumber?: number): Promise<string> {
  const existing = await listAdrs();
  const n = (existing.at(-1)?.number ?? 0) + 1;
  const created: AdrFile = { number: n, fileName: `${String(n).padStart(4, "0")}-${slugify(title)}.md` };

  const old = supersedesNumber === undefined ? undefined : existing.find((a) => a.number === supersedesNumber);
  if (supersedesNumber !== undefined && !old) throw new Error(`ADR ${supersedesNumber} does not exist`);

  await writeFile(path.join(ADR_DIR, created.fileName), template(n, title, old));
  if (old) await markSuperseded(old, created);
  return created.fileName;
}

// Usage: npx tsx adr.ts "Publish ledger events through a transactional outbox" 3
const [title, supersedes] = process.argv.slice(2);
if (!title) {
  console.error('Usage: adr "<title>" [supersedes-number]');
  process.exit(1);
}
console.log(await newAdr(title, supersedes ? Number(supersedes) : undefined));
```

उपकरण तीन चीज़ें करता है जो मायने रखती हैं: यह कभी एक संख्या का पुन: उपयोग नहीं करता, यह कभी एक स्वीकृत record के मुख्य भाग को नहीं हटाता या फिर से लिखता, और यह प्रतिस्थापन links को द्विदिश रखता है ताकि एक पुराने record पर पहुँचने वाला पाठक वर्तमान वाले पर भेजा जाए।

## कब उपयोग करें

- एक निर्णय पलटना कठिन है: एक database, एक messaging शैली, एक सर्विस सीमा, एक प्रमाणीकरण योजना, एक सार्वजनिक API परिपाटी।
- टीम एक ही प्रश्न पर बार-बार बहस करती रहती है, या नवागंतुक पूछते रहते हैं “यह ऐसा क्यों है?”
- लोग अक्सर टीमों के बीच घूमते हैं, या सिस्टम उन लोगों द्वारा बनाए रखा जाएगा जिन्होंने इसे नहीं बनाया।
- आपको अनुपालन या सुरक्षा समीक्षा के लिए डिज़ाइन तर्क का एक audit trail चाहिए।
- एक निर्णय एक [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/) के ज़रिए लिया गया और आप परिणाम का एक संक्षिप्त, टिकाऊ record चाहते हैं।

## कब उपयोग न करें

- विकल्प आसानी से पलटने योग्य और स्थानीय है, जैसे एक helper function का नाम या एक module के अंदर उपयोग की एक library। एक कोड टिप्पणी पर्याप्त है।
- निर्णय पहले से एक व्यापक रूप से समझे मानक या framework default द्वारा encode और समझाया गया है जिसका टीम बस पालन करती है।
- टीम केवल एक प्रक्रिया checklist को संतुष्ट करने के लिए ADRs लिखेगी, boilerplate उत्पन्न करते हुए जिसे कोई नहीं पढ़ता। पहले प्रोत्साहन ठीक करें।
- आप अभी भी खोज रहे हैं और कुछ तय नहीं किया। पहले एक [स्पाइक](../स्पाइक/) चलाएँ; जब एक निर्णय हो तब इसे दर्ज करें।
- “निर्णय” वास्तव में कई खुले प्रश्नों के साथ एक लंबी डिज़ाइन चर्चा है। चर्चा के लिए एक RFC या डिज़ाइन दस्तावेज़ उपयोग करें, फिर एक ADR निचोड़ें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लिखने में सस्ता: एक पृष्ठ, सादा text, repository में | केवल उतना अच्छा जितना निर्णय के समय उन्हें लिखने का अनुशासन |
| कोड के बगल में रहता है और इसके साथ versioned है | पूर्वव्यापी ADRs संदर्भ को अपूर्ण रूप से पुनर्निर्मित करते हैं |
| इतिहास प्रतिस्थापन के ज़रिए संरक्षित होता है, अधिलेखित नहीं | एक लंबा log एक सूचकांक या tags के बिना नेविगेट करना कठिन हो जाता है |
| नवागंतुकों और भविष्य के अनुरक्षकों को “क्यों” देता है | अगर हर छोटे विकल्प को एक चाहिए तो नौकरशाही बन सकता है |
| सामान्य pull requests के ज़रिए निर्णयों को समीक्षा योग्य बनाता है | तर्क दर्ज करता है, प्रवर्तन नहीं; कोड निर्णय से भटक सकता है |

केंद्रीय तनाव पकड़ और लागत के बीच है। बहुत कम दर्ज करें और आप तर्क खो देते हैं; बहुत अधिक दर्ज करें और कोई records नहीं पढ़ता, या टीम उन्हें लिखना बंद कर देती है। सबसे अच्छा बिंदु वे निर्णय हैं जो पलटने में महँगे हैं या जिन पर प्रश्न उठने की संभावना है। और क्योंकि एक ADR केवल इरादे का वर्णन करता है, महत्वपूर्ण वालों को एक [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/) के साथ जोड़ें जो जाँचता है कि कोड अभी भी उनका सम्मान करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जब आप तय करें तब इसे लिखें।** संदर्भ निर्णय के क्षण में सबसे ताज़ा है। महत्वपूर्ण legacy निर्णयों के लिए पूर्वव्यापी records अभी भी सार्थक हैं, लेकिन उन्हें ऐसा चिह्नित करें।
- **परिणामों को ईमानदार रखें।** नकारात्मक परिणाम सबसे मूल्यवान हिस्सा हैं। एक record जो केवल लाभ सूचीबद्ध करता है marketing जैसा पढ़ता है और उस पर भरोसा नहीं किया जाएगा।
- **ADRs की pull requests के रूप में समीक्षा करें।** PR खुला रहने तक Proposed स्थिति, merge पर Accepted। यह एक ऐसे workflow का पुन: उपयोग करता है जिसे हर कोई पहले से जानता है।
- **दोनों तरफ़ link करें।** प्रतिस्थापित records आगे इंगित करते हैं; नए records पीछे इंगित करते हैं। जब मदद करे तो ADRs को उस कोड से link करें जिसे वे प्रभावित करते हैं, उदाहरण के लिए एक module के README में।
- **इतिहास संपादित न करें।** एक typo ठीक करना ठीक है; जो तय किया गया उसे बदलना नहीं। प्रतिस्थापन उसी के लिए है।
- **log का दायरा तय करें।** प्रति repository या प्रति सिस्टम एक log सामान्य है। संगठन-व्यापी निर्णय एक केंद्रीय log में रह सकते हैं जिसे टीम logs संदर्भित करते हैं।
- **सड़ते निर्णयों से बचें।** बिना समझाए बचे हुए अवशेषों से भरा एक codebase [लावा फ़्लो](../लावा-फ़्लो/) है; ADRs यह बताना आसान बनाते हैं कि क्या जानबूझकर है और क्या जा सकता है।

## ज्ञात उपयोग

- माइकल नायगार्ड ने 2011 में Cognitect में प्रारूप प्रस्तुत किया, और यह वहाँ से व्यापक रूप से फैला।
- थॉटवर्क्स Technology Radar ने “lightweight architecture decision records” को अपनी Adopt ring में रखा।
- माइक्रोसॉफ़्ट का Azure Well-Architected Framework एक architecture decision record बनाए रखने की अनुशंसा करता है।
- स्पॉटिफ़ाई engineering ने सार्वजनिक रूप से लिखा है कि इसकी टीमें ADRs कब लिखती हैं।
- खुले tooling में Nat Pryce का `adr-tools` और adr.github.io समुदाय द्वारा बनाए रखा MADR template शामिल है।

## संबंधित पैटर्न

- [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/): एक निर्णय से पहले की चर्चा; एक ADR इसके बाद का संक्षिप्त record है।
- [आर्किटेक्चर फ़िटनेस फ़ंक्शन](../आर्किटेक्चर-फ़िटनेस-फ़ंक्शन/): एक दर्ज निर्णय को एक स्वचालित जाँच में बदलता है।
- [आर्किटेक्ट भी इम्प्लीमेंट करता है](../आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है/): बनाने वाले architects अधिक ज़मीनी निर्णय records लिखते हैं।
- [कोड रिव्यू](../कोड-रिव्यू/): ADRs प्रस्तावित और स्वीकार करने की सामान्य प्रणाली।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): कई महत्वपूर्ण निर्णय उन सीमाओं के बारे में हैं जो टीम संरचना को प्रतिबिंबित करती हैं, और एक record के योग्य हैं।
- [लावा फ़्लो](../लावा-फ़्लो/): बिना समझाए बचे कोड का anti-pattern जिसे एक निर्णय log रोकने में मदद करता है।
- [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/): वह विफलता मोड जब एक टीम किसी निर्णय पर प्रतिबद्ध नहीं हो सकती; स्पष्ट परिणामों के साथ एक छोटा ADR टीमों को प्रतिबद्ध होने और आगे बढ़ने में मदद करता है।

## संदर्भ और आगे पढ़ने के लिए

- Michael Nygard, “Documenting Architecture Decisions”, Cognitect blog, 2011। मूल विवरण। <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Architectural Decision Records समुदाय site, MADR template सहित। <https://adr.github.io/>
- Martin Fowler, “Architecture Decision Record”, martinfowler.com। <https://martinfowler.com/bliki/ArchitectureDecisionRecord.html>
- Microsoft, “Maintain an architecture decision record (ADR)”, Azure Well-Architected Framework। <https://learn.microsoft.com/en-us/azure/well-architected/architect-role/architecture-decision-record>
- Thoughtworks Technology Radar, “Lightweight Architecture Decision Records”। <https://www.thoughtworks.com/radar/techniques/lightweight-architecture-decision-records>
- Spotify Engineering, “When Should I Write an Architecture Decision Record”, 2020। <https://engineering.atspotify.com/2020/04/when-should-i-write-an-architecture-decision-record>
- Andrew Harmel-Law, “Scaling the Practice of Architecture, Conversationally”, martinfowler.com, 2021। एक सलाह प्रक्रिया के भीतर ADRs उपयोग करता है। <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Nat Pryce, adr-tools। <https://github.com/npryce/adr-tools>
- Michael Keeling, *Design It! From Programmer to Software Architect*, Pragmatic Bookshelf, 2017। <https://pragprog.com/titles/mkdsa/design-it/>
- Wikipedia, “Architectural decision”। <https://en.wikipedia.org/wiki/Architectural_decision>
