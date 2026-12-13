---
title: अप्रूवल टेस्टिंग
slug: अप्रूवल-टेस्टिंग
category: testing
kind: pattern
summary: एक पूरे output को test के बगल में संग्रहीत एक पहले स्वीकृत copy के विरुद्ध सत्यापित करें, और एक मनुष्य को assertions लिखने के बजाय एक diff की समीक्षा करके बदलावों को स्वीकृत करने दें।
aliases:
  - अप्रूवल टेस्टिंग
  - स्वीकृति परीक्षण
  - गोल्डन मास्टर टेस्टिंग
  - स्नैपशॉट टेस्टिंग
  - Approval Testing
  - Golden Master Testing
  - Snapshot Testing
tags:
  - regression-testing
  - legacy-code
  - test-oracle
  - unit-testing
related:
  - कैरेक्टराइज़ेशन-टेस्ट
  - कस्टम-असर्शन
  - पैरामीटराइज़्ड-टेस्ट
  - प्रॉपर्टी-आधारित-टेस्टिंग
  - हम्बल-ऑब्जेक्ट
  - टेस्ट-ड्रिवन-डेवलपमेंट
  - म्यूटेशन-टेस्टिंग
---
# अप्रूवल टेस्टिंग

## सारांश

एक approval test में, आप अपेक्षित मान को test में नहीं लिखते। test परिणाम को पाठ (या एक छवि) में बदलता है, इसे एक “received” file के रूप में सहेजता है, और इसकी तुलना version control में रखी एक “approved” file से करता है। अगर वे मेल खाते हैं, तो test पास होता है। अगर वे भिन्न हैं, तो उपकरण आपको एक diff दिखाता है, और आप या तो कोड ठीक करते हैं या received file को बढ़ावा देकर नया output स्वीकृत करते हैं। Llewellyn Falco की ApprovalTests libraries ने इस दृष्टिकोण को लोकप्रिय बनाया; Jest और Vitest में snapshot testing एक निकट संबंधी है।

## अन्य नाम

गोल्डन मास्टर टेस्टिंग (Golden Master Testing), विशेष रूप से जब approved file एक legacy सिस्टम का output पकड़ती है। स्नैपशॉट टेस्टिंग (Snapshot Testing), वह नाम जिसे अधिकांश JavaScript developers जानते हैं, हालाँकि snapshot उपकरण नीचे कवर किए एक महत्वपूर्ण विवरण में भिन्न हैं।

## उद्देश्य

जटिल, संरचित output जाँचना सस्ता बनाएँ, एक मनुष्य को एक बार एक rendered परिणाम का निर्णय करने देकर, उस निर्णय को संग्रहीत करके, और machine को हर बाद के run की इससे तुलना करने देकर।

## समस्या

आपकी logistics सर्विस packing slips print करती है। एक slip में warehouse और ऑर्डर के साथ एक header, मात्राओं और वज़नों के साथ bin द्वारा समूहित items की एक table, batteries और aerosols के लिए ख़तरा सूचनाएँ, अंतरराष्ट्रीय ऑर्डरों के लिए एक customs खंड, और योग हैं। आपको समूहीकरण तर्क बदलना है, और आप tests चाहते हैं।

इसके लिए assertions लिखना दुखद है। एक पूर्ण test दर्जनों तथ्य जाँचेगा: कि दूसरी पंक्ति में ऑर्डर संख्या है, कि batteries पंक्ति के बाद सही सूचना आती है, कि योग पंक्ति एक दशमलव तक round होती है। हर assertion एक टुकड़ा चुनता है, इसलिए test लंबा है, ग़लत चीज़ों (सटीक पंक्ति संख्याओं) के बारे में नाज़ुक है, और उस सब से अंधा है जिसका यह उल्लेख नहीं करता। एक भटकी दोहरी पंक्ति पास होगी। इससे भी बुरा, जब स्वरूप जान-बूझकर बदलता है, तो आपको हर टुकड़ा assertion हाथ से फिर से लिखना होता है।

इस बीच, जिस प्रश्न की आपको वास्तव में परवाह है, “क्या यह slip सही दिखती है?”, वह है जिसका उत्तर एक व्यक्ति इसे देखकर सेकंडों में देता है।

## संदर्भ और प्रभावी कारक

- **output बड़ा और संरचित है।** रिपोर्टें, दस्तावेज़, rendered HTML, serialized API प्रतिक्रियाएँ, और log transcripts को कुछ समानता जाँचों से वर्णित करना कठिन है।
- **मनुष्य आँख से शुद्धता का अच्छा निर्णय करते हैं।** पूरा output देखना उन त्रुटियों को प्रकट करता है जो टुकड़ा assertions चूक जाते हैं।
- **अपेक्षित मान type करना थकाऊ है।** एक 60-पंक्ति रिपोर्ट को एक test literal में copy करना धीमा और त्रुटि-प्रवण है।
- **इच्छित बदलाव सस्ते होने चाहिए।** जब स्वरूप जान-बूझकर बदलता है, तो अपेक्षा अद्यतन करने में एक action लगना चाहिए, एक दोपहर नहीं।
- **अनिच्छित बदलाव ज़ोरदार होने चाहिए।** output में जो कुछ भी हिलता है उसे एक पठनीय diff के साथ test को विफल करना चाहिए।
- **कुछ output अस्थिर है।** timestamps, उत्पन्न IDs, और अक्रमित संग्रह runs के बीच बदलते हैं और सामान्यीकृत किए जाने चाहिए।

## समाधान

test को तीन हिस्सों में अलग करें: output उत्पन्न करना, इसकी तुलना करना, और इसे स्वीकृत करना।

1. **उत्पन्न करें।** test कोड बुलाता है और परिणाम को एक स्थिर, मानव-पठनीय रूप में बदलता है: सादा पाठ, pretty-printed JSON, या एक छवि। इस rendering को समीक्षा के लिए डिज़ाइन करें, क्योंकि लोग इसे diffs में पढ़ेंगे।
2. **साफ़ करें।** अस्थिर मानों (timestamps, UUIDs, अस्थायी paths) को placeholders से बदलें, ताकि output नियतात्मक हो।
3. **तुलना करें।** output को एक `*.received.*` file में लिखें और इसकी तुलना test के बगल में संग्रहीत `*.approved.*` file से करें। बराबर का मतलब पास; received file हटा दी जाती है।
4. **रिपोर्ट करें।** एक बेमेल पर, test को विफल करें और received और approved के बीच एक [diff](https://en.wikipedia.org/wiki/Diff) खोलें, एक terminal या एक diff उपकरण में।
5. **स्वीकृत करें।** अगर नया output सही है, तो developer received file का नाम बदलता है या approved पर copy करता है और इसे commit करता है। approved file अब नई अपेक्षा दर्ज करती है, और code review बदलाव को एक पठनीय diff के रूप में देखता है।

प्रतिभागी हैं:

- **System under test**: वह कोड जो output उत्पन्न करता है।
- **Printer**: परिणाम को स्थिर, समीक्षा योग्य पाठ के रूप में render करता है।
- **Scrubber**: अनियतात्मक मानों को बदलता है।
- **Approver**: received और approved files की तुलना करता है।
- **Reporter**: एक मनुष्य को अंतर दिखाता है।
- **Approved file**: संग्रहीत [test oracle](https://en.wikipedia.org/wiki/Test_oracle), version control में।

**Approval testing बनाम snapshot testing।** तंत्र वही है, लेकिन डिफ़ॉल्ट भिन्न है। ApprovalTests पहली बार test चलने पर विफल होता है, क्योंकि कोई approved file मौजूद नहीं: किसी को output देखना और इसे स्वीकृत करना होगा। Jest और Vitest snapshot testing पहले run पर snapshot स्वचालित रूप से लिखते हैं और पास होते हैं। वह डिफ़ॉल्ट सुविधाजनक और ख़तरनाक है, क्योंकि कुछ भी किसी को यह पढ़ने के लिए बाध्य नहीं करता कि क्या दर्ज हुआ। आप जो भी उपकरण उपयोग करें, approval अनुशासन अपनाएँ: हर नए या बदले snapshot की उतनी ही सावधानी से समीक्षा करें जितनी कोड की।

**Approval testing बनाम characterization testing।** एक [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) एक उद्देश्य है: दर्ज करें कि legacy कोड आज क्या करता है। approval testing एक तंत्र है, और नए कोड के लिए भी काम करता है, जहाँ पहली स्वीकृति निर्णय का एक वास्तविक कार्य है। approval उपकरण संयोग से बड़े outputs के लिए characterization tests लिखने का एक उत्कृष्ट तरीक़ा हैं।

## संरचना

```mermaid
flowchart LR
    SUT["System under test"] --> Printer["Printer and scrubber"]
    Printer --> Received["slip.received.txt"]
    Approved["slip.approved.txt (in git)"] --> Compare{"Equal?"}
    Received --> Compare
    Compare -->|yes| Pass["Pass, delete received"]
    Compare -->|no| Reporter["Fail and show diff"]
    Reporter --> Human["Developer reviews"]
    Human -->|"output is right"| Approve["Copy received over approved, commit"]
    Human -->|"output is wrong"| Fix["Fix the code"]
```

approved file एकमात्र अपेक्षा है। एक मनुष्य इसे एक बार, स्वीकृति के ज़रिए, लिखता है, और machine तब से इसे लागू करती है। received file क्षणिक है: यह केवल तब मौजूद होती है जब एक test विफल हो रहा हो, और आमतौर पर version control द्वारा अनदेखी की जाती है।

## उदाहरण

एक न्यूनतम approval helper यांत्रिकी दिखाता है। Node.js के लिए ApprovalTests जैसी libraries diff-उपकरण reporters, संयोजन helpers, और परंपराएँ जोड़ती हैं, लेकिन core छोटा है।

```typescript
// approvals.ts
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect } from "vitest";

export type Scrubber = (text: string) => string;

export const scrubIsoTimestamps: Scrubber = (text) =>
  text.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, "<timestamp>");

export const scrubUuids: Scrubber = (text) => {
  const seen = new Map<string, string>();
  return text.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (id) => {
    if (!seen.has(id)) seen.set(id, `<uuid_${seen.size + 1}>`);
    return seen.get(id)!;
  });
};

export function verify(testDir: string, name: string, output: string, scrubbers: Scrubber[] = []): void {
  const dir = path.join(testDir, "approved");
  mkdirSync(dir, { recursive: true });
  const approvedPath = path.join(dir, `${name}.approved.txt`);
  const receivedPath = path.join(dir, `${name}.received.txt`);
  const received = scrubbers.reduce((text, scrub) => scrub(text), output).replace(/\r\n/g, "\n");
  const approved = existsSync(approvedPath) ? readFileSync(approvedPath, "utf8") : "";

  if (received === approved) {
    rmSync(receivedPath, { force: true });
    return;
  }
  writeFileSync(receivedPath, received);
  // Shows a line diff in the test output. To approve: mv the .received.txt file over the .approved.txt file.
  expect(received, `Not approved. Review ${receivedPath}`).toBe(approved);
}
```

printer domain परिणाम को समीक्षा के लिए डिज़ाइन किए पाठ में बदलता है। यहाँ slip renderer पहले से पाठ उत्पन्न करता है; एक JSON API के लिए, क्रमबद्ध keys के साथ pretty-printing वही भूमिका निभाती है।

```typescript
// packing-slip.approval.test.ts
import { describe, it } from "vitest";
import { verify, scrubIsoTimestamps, scrubUuids } from "./approvals.js";
import { renderPackingSlip, type Shipment } from "./packing-slip.js";

const here = import.meta.dirname;

const shipment: Shipment = {
  shipmentId: "3f2b8c1e-9a4d-4f7e-8b21-0c5d7e9f1a23",
  orderNumber: "SO-20931",
  warehouse: "Reno NV-2",
  printedAt: new Date(),
  destination: { country: "CA", postalCode: "M5V 2T6" },
  items: [
    { sku: "LAMP-OAK", description: "Oak desk lamp", bin: "C-14", quantity: 1, unitWeightKg: 2.35, hazard: null },
    { sku: "BATT-AA8", description: "AA batteries, 8 pack", bin: "A-02", quantity: 3, unitWeightKg: 0.19, hazard: "lithium" },
    { sku: "BULB-E26", description: "LED bulb E26", bin: "A-02", quantity: 2, unitWeightKg: 0.06, hazard: null },
  ],
};

describe("renderPackingSlip", () => {
  it("prints an international slip with hazard and customs sections", () => {
    verify(here, "international-slip", renderPackingSlip(shipment), [scrubIsoTimestamps, scrubUuids]);
  });
});
```

पहला run विफल होता है, क्योंकि `international-slip.approved.txt` मौजूद नहीं। आप received file खोलते हैं और इसे वैसे पढ़ते हैं जैसे एक warehouse picker पढ़ेगा।

```text
PACKING SLIP  SO-20931
Shipment <uuid_1>  printed <timestamp>
From: Reno NV-2   To: CA M5V 2T6

BIN A-02
  BATT-AA8  AA batteries, 8 pack     x3   0.57 kg  [LITHIUM]
  BULB-E26  LED bulb E26             x2   0.12 kg
BIN C-14
  LAMP-OAK  Oak desk lamp            x1   2.35 kg

Total weight: 3.0 kg
Hazard notice: contains lithium batteries. Do not ship by air without UN3481 label.
Customs: 3 lines, commercial invoice required.
```

यह सही दिखता है, इसलिए आप इसका नाम `.approved.txt` में बदलते हैं और commit करते हैं। बाद में, जब कोई bin समूहीकरण बदलता है, तो test एक diff के साथ विफल होता है जो ठीक दिखाता है कि कौन सी पंक्तियाँ हिलीं। अगर बदलाव इच्छित था, तो इसे स्वीकृत करना एक नाम बदलना है, और समीक्षक pull request में नई slip देखता है।

**Combination approvals** इसे और आगे ले जाते हैं। एक इनपुट के बजाय, कुछ इनपुट मानों (घरेलू और अंतरराष्ट्रीय, ख़तरों के साथ और बिना, एक item और कई) के हर संयोजन के लिए outputs की एक table एक अकेली approved file में render करें। ApprovalTests इसके लिए helpers देता है; नेस्टेड loops की एक जोड़ी ऊपर के `verify` के साथ वही करती है। एक file तब दर्जनों मामलों का दस्तावेज़ीकरण करती है, जो legacy कोड के इनपुट क्षेत्र का चरित्रांकन करने का एक सस्ता तरीक़ा है।

## कब उपयोग करें

- output बड़ा, पाठ्य, या दृश्य है: रिपोर्टें, दस्तावेज़, emails, rendered घटक, serialized API payloads, उत्पन्न कोड।
- एक व्यक्ति output देखकर शुद्धता का निर्णय उसके बारे में तथ्य सूचीबद्ध करने से अधिक आसानी से कर सकता है।
- आप legacy कोड का चरित्रांकन कर रहे हैं और कई outputs जल्दी पकड़ना चाहते हैं।
- output स्वरूप समय-समय पर जान-बूझकर बदलता है, और अपेक्षाओं को हाथ से अद्यतन करना महँगा होगा।
- समीक्षक pull requests में वास्तविक output का एक diff देखने से लाभान्वित होते हैं।

## कब उपयोग न करें

- परिणाम एक अकेली संख्या या एक छोटा मान है। एक सादा assertion स्पष्ट है।
- output नियतात्मक नहीं है और एक स्थिर रूप में साफ़ नहीं किया जा सकता।
- टीम बदलावों को पढ़े बिना स्वीकृत करती है। तब approved files एक रबर stamp बन जाती हैं और tests कुछ सिद्ध नहीं करते। snapshot उपकरण जो पहले run पर स्वतः-दर्ज करते हैं इस विफलता को विशेष रूप से आसान बनाते हैं।
- आप एक पूरे rendering से अधिक एक विशिष्ट नियम की परवाह करते हैं (उदाहरण के लिए, “योग पंक्तियों के जोड़ के बराबर है”)। नियम को एक [कस्टम असर्शन](../कस्टम-असर्शन/) या एक [property](../प्रॉपर्टी-आधारित-टेस्टिंग/) से बताएँ।
- output विशाल है और हर सुविधा के साथ बदलता है। समीक्षा के लिए बहुत बड़े diffs लोगों को अंधाधुंध स्वीकृत करने के लिए प्रशिक्षित करते हैं; printer को परीक्षण के तहत हिस्से तक संकीर्ण करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पूरा output जाँचता है, उन बदलावों को पकड़ते हुए जिन्हें कोई टुकड़ा assertion नहीं पकड़ेगा | output में हर इच्छित बदलाव का मतलब files को फिर से स्वीकृत करना है |
| tests छोटे हैं; अपेक्षा एक पठनीय file में रहती है | स्वीकृति गुणवत्ता पूरी तरह समीक्षक के ध्यान पर निर्भर है |
| अपेक्षाएँ अद्यतन करना एक नाम बदलना है, एक diff के रूप में समीक्षित | अस्थिर मानों को scrubbers चाहिए, और एक चूकना flaky tests पैदा करता है |
| legacy output का जल्दी चरित्रांकन करने के लिए उत्कृष्ट | एक विफल test कहता है “कुछ बदला”, यह नहीं कि कौन सा नियम टूटा |
| approved files वास्तविक outputs के दस्तावेज़ीकरण का भी काम करती हैं | approved files हज़ारों पंक्तियों में भटक सकती हैं जिन्हें कोई नहीं पढ़ता |

केंद्रीय तनाव विस्तार और इरादे के बीच है। एक approval test सब कुछ एक साथ जाँचता है, यही कारण है कि यह आश्चर्य पकड़ता है; यह विशेष रूप से कुछ भी assert नहीं करता, यही कारण है कि इसकी विफलताओं को मानव व्याख्या चाहिए और यह ग़लतियों को लॉक कर सकता है। printers को इस पर केंद्रित रखें कि test किस बारे में है, approved files को पढ़ने योग्य छोटा रखें, और सबसे अधिक मायने रखने वाले नियमों के लिए approval tests को कुछ इरादा-प्रकट करने वाले assertions के साथ जोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **printer को diffs के लिए डिज़ाइन करें।** प्रति पंक्ति एक तथ्य, स्थिर क्रम, संरेखित columns, और कोई आकस्मिक शोर नहीं। एक अच्छा printer एक विफल diff को स्व-व्याख्यात्मक बनाता है।
- **सुसंगत रूप से साफ़ करें।** हर विशिष्ट ID को एक क्रमांकित placeholder पर map करें, जैसा `scrubUuids` करता है, ताकि IDs के बीच संबंध दृश्यमान रहें।
- **git में received files को अनदेखा करें।** `.gitignore` में `*.received.*` जोड़ें ताकि वे कभी संयोग से commit न हों।
- **पंक्ति अंत और encodings को सामान्यीकृत करें।** वरना Windows और Unix machines समान output के बारे में असहमत होती हैं।
- **प्रति परिदृश्य एक approved file को प्राथमिकता दें।** छोटी files स्पष्ट diffs उत्पन्न करती हैं और आपको एक नज़र में देखने देती हैं कि कौन सा परिदृश्य बदला।
- **स्वीकृति को code review के रूप में मानें।** एक pull request में snapshot अद्यतन कोड जितनी ही जाँच के हक़दार हैं; `vitest -u` या `jest -u` जैसे उपकरण सब कुछ एक साथ स्वीकार करते हैं, इसलिए उन्हें केवल diffs पढ़ने के बाद उपयोग करें।
- **rendering को तर्क से अलग करें।** एक [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/) सीमा स्वरूपण को एक जगह रखती है जिसे स्वीकृत करना आसान है, जबकि व्यावसायिक नियमों को पारंपरिक tests मिलते हैं।

## ज्ञात उपयोग

- अप्रूवलटेस्ट्स, Llewellyn Falco द्वारा बनाया गया, Java, C#, Python, C++, Node.js, और दूसरे platforms के लिए उपलब्ध है।
- वेरिफ़ाई, एक .NET snapshot library, उसी शैली में received और verified files उपयोग करती है।
- जेस्ट और वाइटेस्ट snapshot testing (`toMatchSnapshot`, `toMatchInlineSnapshot`, और Vitest का `toMatchFileSnapshot`) इस विचार को JavaScript और TypeScript पर लागू करते हैं, स्वचालित recording के साथ।
- इंस्टा एक interactive समीक्षा command के साथ Rust के लिए snapshot testing देता है।
- टेक्स्टटेस्ट स्वीकृति testing के लिए प्रोग्राम पाठ output और logs की स्वीकृत संस्करणों से तुलना करता है।

## संबंधित पैटर्न

- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): वह उद्देश्य जिसकी approval testing legacy कोड में सबसे अधिक सेवा करती है।
- [कस्टम असर्शन](../कस्टम-असर्शन/): एक विशिष्ट नियम बताता है; पूरे outputs जाँचने वाले approval tests का पूरक।
- [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/): इनपुट की एक table; combination approvals सारे outputs एक file में रखते हैं।
- [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/): विशिष्ट दर्ज outputs के बजाय उत्पन्न इनपुट पर सामान्य नियम जाँचता है।
- [हम्बल ऑब्जेक्ट](../हम्बल-ऑब्जेक्ट/): presentation को अलग करता है ताकि इसे तर्क से अलग स्वीकृत किया जा सके।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): approval tests भी डिज़ाइन चला सकते हैं, पहला सही output स्वीकृत करके।
- [म्यूटेशन टेस्टिंग](../म्यूटेशन-टेस्टिंग/): जाँचता है कि क्या स्वीकृत outputs उस तर्क के प्रति संवेदनशील हैं जिसकी आपको परवाह है।

## संदर्भ और आगे पढ़ने के लिए

- ApprovalTests परियोजना site, Llewellyn Falco और योगदानकर्ताओं के docs और संसाधनों सहित। <https://approvaltests.com/>
- ApprovalTests for Node.js। <https://github.com/approvals/Approvals.NodeJS>
- Jest दस्तावेज़ीकरण, “Snapshot Testing”। <https://jestjs.io/docs/snapshot-testing>
- Vitest दस्तावेज़ीकरण, “Snapshot”। <https://vitest.dev/guide/snapshot>
- Verify (.NET snapshot testing)। <https://github.com/VerifyTests/Verify>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। <https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Emily Bache, Gilded Rose Refactoring Kata, जिसमें कई भाषाओं में approval-test आरंभिक बिंदु शामिल हैं। <https://github.com/emilybache/GildedRose-Refactoring-Kata>
- TextTest। <https://texttest.org/>
- Wikipedia, “Test oracle”। <https://en.wikipedia.org/wiki/Test_oracle>
