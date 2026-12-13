---
title: डॉक्स ऐज़ कोड
slug: डॉक्स-ऐज़-कोड
category: devops
kind: pattern
summary: दस्तावेज़ीकरण को उन्हीं उपकरणों और workflow से लिखें, समीक्षा करें, परखें, version करें, और प्रकाशित करें जो आप कोड के लिए उपयोग करते हैं, आमतौर पर repository में सादे-पाठ files जिन्हें CI pipeline build करती है।
aliases:
  - डॉक्स ऐज़ कोड
  - कोड के रूप में दस्तावेज़ीकरण
  - कोड जैसे दस्तावेज़
  - Docs as Code
  - Docs Like Code
  - Documentation as Code
tags:
  - documentation
  - continuous-integration
  - developer-experience
  - version-control
related:
  - कंटीन्यूअस-इंटीग्रेशन
  - डिप्लॉयमेंट-पाइपलाइन
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - कोड-रिव्यू
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - रनबुक
  - इनर-सोर्स
  - पॉलिसी-ऐज़-कोड
---
# डॉक्स ऐज़ कोड

## सारांश

Docs as Code दस्तावेज़ीकरण को codebase का एक प्रथम-श्रेणी हिस्सा मानता है। docs सादे-पाठ files के रूप में रहते हैं, आमतौर पर [Markdown](https://en.wikipedia.org/wiki/Markdown) या एक समान [lightweight markup language](https://en.wikipedia.org/wiki/Lightweight_markup_language), version control में उस कोड के बगल में जिसका वे वर्णन करते हैं। वे उन्हीं pull requests में बदलते हैं, उन्हीं समीक्षाओं से गुज़रते हैं, continuous integration में स्वचालित परीक्षणों द्वारा जाँचे जाते हैं, और एक pipeline द्वारा प्रकाशित होते हैं, आमतौर पर एक [static site generator](https://en.wikipedia.org/wiki/Static_site_generator) के ज़रिए।

## अन्य नाम

कोड जैसे दस्तावेज़ (Docs Like Code, इस दृष्टिकोण पर Anne Gentle की पुस्तक का शीर्षक), कोड के रूप में दस्तावेज़ीकरण (Documentation as Code)।

## उद्देश्य

दस्तावेज़ीकरण को सटीक और वर्तमान रखें, इसे वहाँ रखकर जहाँ developers पहले से काम करते हैं, इसे कोड जैसे ही सुरक्षा जाल देकर (समीक्षा, इतिहास, स्वचालित जाँचें, दोहराने योग्य builds), और एक docs बदलाव को एक कोड बदलाव जितना सस्ता बनाकर।

## समस्या

एक टीम एक payments API बनाती है। इसके reference docs एक wiki में रहते हैं, इसके architecture notes एक साझा drive में, और इसकी on-call प्रक्रियाएँ एक अलग knowledge base में। एक developer `amount` field का नाम `amountMinor` करते हैं और इसकी इकाई डॉलर से सेंट में बदलते हैं। कोड बदलाव एक घंटे में समीक्षित, परखा, और ship होता है। wiki पृष्ठ तीन सप्ताह बाद अद्यतन होता है, जब एक भागीदार पुराने docs के विरुद्ध integrate करता है और एक ग्राहक से सौ गुना अधिक शुल्क लेता है।

नज़दीक से देखें तो, दस्तावेज़ीकरण कभी बदलाव का हिस्सा नहीं था। समीक्षक इसे pull request में नहीं देख सका। जब docs और कोड असहमत थे तो कुछ विफल नहीं हुआ। wiki में releases से जुड़ा कोई इतिहास नहीं था, इसलिए कोई नहीं बता सका कि एक पृष्ठ API के किस संस्करण का वर्णन करता है। wiki संपादित करने का मतलब एक अलग login, एक अलग editor, और कोई पूर्वावलोकन नहीं कि एक कोड नमूना कैसे render होगा। developers ने, उचित रूप से, वह हिस्सा किया जो जाँचा गया और बाकी को एक सूची में डाल दिया।

[Software documentation](https://en.wikipedia.org/wiki/Software_documentation) तब सड़ता है जब यह उन प्रतिक्रिया loops के बाहर रहता है जो कोड को स्वस्थ रखते हैं। समस्या यह नहीं कि developers परवाह नहीं करते; यह है कि workflow docs को वैकल्पिक और अदृश्य बनाता है।

## संदर्भ और प्रभावी कारक

- **docs और कोड भटकते हैं।** हर कोड बदलाव किसी पृष्ठ को ग़लत बनाने का जोखिम रखता है, और docs कोड से जितने दूर हैं, उतनी कम संभावना कि कोई नोटिस करे।
- **developers अपने editor और repository में रहते हैं।** एक अलग उपकरण घर्षण जोड़ता है, और घर्षण का मतलब है docs छोड़ दिए जाते हैं।
- **समीक्षा त्रुटियाँ पकड़ती है।** peer review अधिकांश टीमों के पास सबसे अच्छा गुणवत्ता gate है, लेकिन केवल उसके लिए जो diff में दिखता है।
- **संस्करण मायने रखते हैं।** एक उत्पाद के संस्करण 2 और संस्करण 3 के उपयोगकर्ताओं को अलग docs चाहिए, जिसे एक अकेला live wiki बुरी तरह संभालता है।
- **लेखक हमेशा developers नहीं होते।** तकनीकी लेखक, सहायता कर्मचारी, और product managers भी योगदान करते हैं, और Git उनके लिए एक बाधा हो सकता है।
- **कुछ docs को समृद्ध layout या ग़ैर-तकनीकी संपादन चाहिए।** marketing पृष्ठ और कानूनी पाठ अन्य उपकरणों में बेहतर फ़िट हो सकते हैं।

## समाधान

software delivery toolchain को दस्तावेज़ीकरण पर लागू करें:

- **version control में सादा पाठ।** docs को Markdown, reStructuredText, या AsciiDoc में लिखें, कोड वाले उसी repository में संग्रहीत (या उसी workflow के साथ एक समर्पित docs repository में)।
- **कोड के साथ docs बदलें।** व्यवहार बदलने वाला एक pull request docs भी बदलता है, और समीक्षा दोनों को कवर करती है। कुछ टीमें लापता docs को एक समीक्षा अवरोधक या [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/) का हिस्सा बनाती हैं।
- **CI में स्वचालित जाँचें।** [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) site build करता है और परीक्षण चलाता है: टूटे links, अमान्य front matter, वर्तनी और शैली linting, compile होने वाले कोड नमूने, और API schema से मेल खाते उत्पन्न reference docs।
- **जहाँ संभव हो उत्पन्न।** API references OpenAPI दस्तावेज़ों, type परिभाषाओं, या doc comments से आते हैं, इसलिए सत्य का स्रोत स्वयं कोड है।
- **स्वचालित प्रकाशन।** एक [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) static site build करती है और merge पर इसे प्रकाशित करती है, हर pull request के लिए पूर्वावलोकन builds और हर release के लिए versioned output के साथ।
- **साझा स्वामित्व।** developers, लेखक, और समीक्षक सभी एक ही workflow के ज़रिए योगदान करते हैं, एक CODEOWNERS file या इसी तरह के समीक्षाओं को सही लोगों तक भेजने के साथ।

प्रतिभागी हैं:

- **Source files**: सादे पाठ में docs, front matter में metadata के साथ।
- **Repository और समीक्षा प्रक्रिया**: जहाँ बदलाव प्रस्तावित, चर्चित, और अनुमोदित होते हैं।
- **Doc tests**: linters और जाँचें जो त्रुटियों पर build विफल करती हैं।
- **Site generator**: source को HTML, PDF, या अन्य outputs में बदलता है।
- **Publishing pipeline**: पूर्वावलोकन और releases deploy करती है।
- **योगदानकर्ता और स्वामी**: लिखते और समीक्षा करते हैं, हर क्षेत्र के लिए जवाबदेह स्वामियों के साथ।

## संरचना

```mermaid
flowchart LR
    Dev[Developer or writer] --> PR[Pull request: code and docs]
    PR --> CI[CI: build, link check, style lint, sample tests]
    CI --> Preview[Preview site]
    Preview --> Review[Review by code and docs owners]
    Review --> Merge[Merge to main]
    Merge --> Build[Static site build]
    Build --> Publish[Published, versioned docs]
```

एक योगदानकर्ता एक pull request में कोड और docs एक साथ बदलता है। CI docs build करता है, जाँचें चलाता है, और एक पूर्वावलोकन deploy करता है ताकि समीक्षक केवल diff नहीं, rendered पृष्ठ पढ़ सकें। समीक्षक दोनों हिस्सों को एक साथ अनुमोदित करते हैं। merge पर, pipeline site build और प्रकाशित करती है; release पर, यह एक versioned प्रति प्रकाशित करती है। loop ठीक वही है जो टीम पहले से कोड के लिए उपयोग करती है, जो मुद्दा है।

## उदाहरण

व्यवहार में Docs as Code का दिल जाँचों का एक समूह है जो docs को वैसे build विफल करवाता है जैसे कोड करता है। यह TypeScript script Node.js पर CI में चलती है। यह `docs` निर्देशिका से गुज़रती है, front matter सत्यापित करती है (हर पृष्ठ को एक स्वामी और एक समीक्षा तिथि चाहिए), जाँचती है कि सापेक्ष links वास्तविक files पर हल होते हैं, और उन पृष्ठों को flag करती है जिनकी लंबे समय से समीक्षा नहीं हुई। यह non-zero के साथ बाहर निकलती है ताकि pull request टूटे docs के साथ merge न हो सके।

```typescript
import { readFile, readdir, access } from "node:fs/promises";
import path from "node:path";

interface DocProblem {
  file: string;
  line?: number;
  message: string;
  severity: "error" | "warning";
}

interface FrontMatter {
  title?: string;
  owner?: string;
  lastReviewed?: string;
}

const STALE_AFTER_DAYS = 180;

async function* markdownFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* markdownFiles(full);
    else if (entry.name.endsWith(".md")) yield full;
  }
}

function parseFrontMatter(text: string): FrontMatter | undefined {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) return undefined;
  const fields: FrontMatter = {};
  for (const line of match[1].split("\n")) {
    const [key, ...rest] = line.split(":");
    const value = rest.join(":").trim();
    if (key === "title" || key === "owner" || key === "lastReviewed") fields[key] = value;
  }
  return fields;
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

export async function checkDocs(root: string, today = new Date()): Promise<DocProblem[]> {
  const problems: DocProblem[] = [];

  for await (const file of markdownFiles(root)) {
    const text = await readFile(file, "utf8");
    const fm = parseFrontMatter(text);

    if (!fm) {
      problems.push({ file, message: "Missing front matter.", severity: "error" });
    } else {
      if (!fm.title) problems.push({ file, message: "Missing title.", severity: "error" });
      if (!fm.owner) problems.push({ file, message: "Missing owner (team responsible for this page).", severity: "error" });
      const reviewed = fm.lastReviewed ? new Date(fm.lastReviewed) : undefined;
      if (!reviewed || Number.isNaN(reviewed.getTime())) {
        problems.push({ file, message: "lastReviewed must be an ISO date.", severity: "error" });
      } else {
        const ageDays = (today.getTime() - reviewed.getTime()) / 86_400_000;
        if (ageDays > STALE_AFTER_DAYS) {
          problems.push({ file, message: `Not reviewed for ${Math.floor(ageDays)} days.`, severity: "warning" });
        }
      }
    }

    const lines = text.split("\n");
    let inFence = false;
    for (const [index, line] of lines.entries()) {
      if (line.trimStart().startsWith("`".repeat(3))) inFence = !inFence;
      if (inFence) continue;
      for (const m of line.matchAll(/\]\((?!https?:|mailto:|#)([^)#\s]+)(#[^)]*)?\)/g)) {
        const target = path.resolve(path.dirname(file), m[1]);
        const candidates = [target, path.join(target, "index.md"), `${target}.md`];
        const found = (await Promise.all(candidates.map(exists))).some(Boolean);
        if (!found) problems.push({ file, line: index + 1, message: `Broken link: ${m[1]}`, severity: "error" });
      }
    }
  }
  return problems;
}

// Usage in CI, for example: npx tsx scripts/check-docs.ts
const problems = await checkDocs("docs");
for (const p of problems) {
  const where = p.line ? `${p.file}:${p.line}` : p.file;
  console.log(`${p.severity.toUpperCase()} ${where} ${p.message}`);
}
const errors = problems.filter((p) => p.severity === "error").length;
console.log(`${problems.length} problems, ${errors} errors`);
if (errors > 0) {
  throw new Error("Documentation checks failed.");
}
```

एक वास्तविक सेटअप उसी job में और जाँचें जोड़ता है: शैली मार्गदर्शक नियमों के लिए Vale जैसा एक गद्य linter, एक चरण जो हर fenced TypeScript नमूने को वर्तमान library के विरुद्ध compile करता है, और प्रकाशित API reference और कोड से उत्पन्न OpenAPI दस्तावेज़ के बीच एक diff। हर जाँच मौन doc सड़न की एक श्रेणी को एक लाल build में बदलती है जिसे merge करने से पहले किसी को ठीक करना होगा।

## कब उपयोग करें

- developer-सामने दस्तावेज़ीकरण: engineers द्वारा बनाए एक उत्पाद के लिए API references, SDK मार्गदर्शिकाएँ, READMEs, tutorials, और how-to मार्गदर्शिकाएँ।
- परिचालन docs जिन्हें सिस्टम से मेल खाना चाहिए, जैसे हर सर्विस के लिए एक [रनबुक](../रनबुक/), सर्विस के कोड के बगल में रखी।
- एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) जैसे design records, जो इतिहास और समीक्षा से लाभान्वित होते हैं।
- कई समर्थित संस्करणों वाले उत्पाद, जहाँ docs प्रति release प्रकाशित होने चाहिए।
- open-source और [इनर सोर्स](../इनर-सोर्स/) projects, जहाँ योगदानकर्ता पहले से pull requests उपयोग करते हैं।

## कब उपयोग न करें

- ज़्यादातर उन लोगों द्वारा अनुरक्षित सामग्री जो Git उपयोग नहीं करते और उचित रूप से इसे सीख नहीं सकते, जैसे एक बिक्री टीम की playbooks; एक wiki या CMS (content management system) को अधिक योगदान मिलेंगे।
- अत्यधिक दृश्य या layout-भारी दस्तावेज़, जैसे marketing पृष्ठ या मुद्रित brochures, जहाँ सादा पाठ माध्यम से लड़ता है।
- तेज़, अनौपचारिक टीम notes और बैठक कार्यवृत्त, जहाँ समीक्षा और CI बिना मेल खाते लाभ के घर्षण जोड़ते हैं।
- toolchain को वित्त पोषित करने के अनिच्छुक संगठन; विफल, अनदेखी जाँचों वाली एक docs pipeline एक सरल wiki से बदतर है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| docs कोड वाले उसी pull request में बदलते हैं, इसलिए वे कम भटकते हैं। | Git, Markdown, और pull requests ग़ैर-developer योगदानकर्ताओं के लिए एक बाधा हैं। |
| समीक्षा, इतिहास, blame, और rollback version control से मुफ़्त आते हैं। | site generator और CI जाँचों को बनाना और बनाए रखना वास्तविक engineering काम है। |
| स्वचालित जाँचें पाठकों से पहले टूटे links, ख़राब नमूने, और शैली मुद्दे पकड़ती हैं। | सादा पाठ layout, embedded media, और real-time सहयोगी संपादन सीमित करता है। |
| versioned प्रकाशन docs को releases से मिलाता है। | जाँचें शोरगुल वाली हो सकती हैं, और शोरगुल वाली जाँचें अक्षम कर दी जाती हैं। |
| जब workflow परिचित हो तो developers अधिक docs लिखते हैं। | docs को repo में रखना अपने आप उन्हें अच्छी तरह लिखा या व्यवस्थित नहीं बनाता। |

केंद्रीय तनाव कठोरता और सुलभता के बीच है। आप docs को जितना कोड जैसा व्यवहार कराते हैं, वे developers के लिए उतने विश्वसनीय और बाकी सबके लिए उतने डराने वाले बनते हैं। टीमें इसे अलग तरीकों से हल करती हैं: web-आधारित editors जो पर्दे के पीछे pull requests खोलते हैं, तकनीकी लेखक जो संरचना और शैली के स्वामी हैं जबकि developers सटीकता के स्वामी हैं, या एक विभाजन जहाँ developer docs Docs as Code का पालन करते हैं और अन्य सामग्री एक CMS में रहती है। यह भी याद रखें कि पैटर्न workflow ठीक करता है, लेखन नहीं: Diátaxis जैसे संरचना frameworks और एक स्पष्ट शैली मार्गदर्शक अभी भी चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Docs as Code बनाम Infrastructure as Code और Policy as Code।** [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) और [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/) machine-निष्पादित परिभाषाओं को versionable और परीक्षण योग्य बनाते हैं। Docs as Code वही workflow मनुष्यों के लिए लिखे पाठ पर लागू करता है; files निष्पादित नहीं होतीं, लेकिन उनके आसपास की pipeline होती है।
- **Docs as Code बनाम Architecture Decision Records।** एक ADR एक विशिष्ट प्रकार का दस्तावेज़ है; Docs as Code वह workflow है जिसे ADRs, runbooks, और मार्गदर्शिकाएँ सभी साझा कर सकती हैं।
- **स्वामित्व को files में रखें।** एक `owner` field या एक CODEOWNERS प्रविष्टि समीक्षाओं को भेजती है और बासी पृष्ठों को पूछने के लिए एक स्पष्ट व्यक्ति देती है।
- **हर pull request का पूर्वावलोकन करें।** समीक्षक एक Markdown diff की तुलना में rendered पृष्ठ पर कहीं अधिक पकड़ते हैं।
- **कुछ जाँचों से शुरू करें।** link जाँच और build सफलता सस्ती और उच्च मूल्य वाली हैं। शैली linting धीरे-धीरे जोड़ें, पहले चेतावनियों के रूप में, ताकि टीम लाल builds अनदेखा करना न सीखे।
- **source से references उत्पन्न करें।** हाथ से लिखे API references भटकते हैं; उत्पन्न नहीं भटक सकते, जब तक generator CI में चलता है।
- **योगदान बाधा घटाएँ।** एक “इस पृष्ठ को संपादित करें” link जो hosting platform के web editor में file खोलता है छोटे सुधारों को किसी के लिए भी आसान बनाता है।
- **कोड नमूनों का परीक्षण करें।** fenced नमूने निकालें और उन्हें compile या चलाएँ; नमूने वहाँ हैं जहाँ से पाठक copy करते हैं, इसलिए वहाँ त्रुटियाँ सबसे ज़्यादा चोट पहुँचाती हैं।

## ज्ञात उपयोग

- गूगल की आंतरिक दस्तावेज़ीकरण प्रणाली, g3doc, Markdown docs को source code के बगल में रखती है; *Software Engineering at Google* अपने दस्तावेज़ीकरण अध्याय में दृष्टिकोण का वर्णन करती है।
- कुबेरनेटीज़ दस्तावेज़ीकरण एक सार्वजनिक GitHub repository में Markdown है, Hugo static site generator से build और pull requests के ज़रिए समीक्षित।
- गिटलैब का product दस्तावेज़ीकरण GitLab repository में रहता है और सुविधाओं के साथ बदला जाता है।
- रीड द डॉक्स कई open-source projects के लिए Sphinx या MkDocs उपयोग करके repositories से versioned दस्तावेज़ीकरण build और host करता है।
- राइट द डॉक्स समुदाय दृष्टिकोण को बढ़ावा देता है और इसका एक मार्गदर्शक रखता है।

## संबंधित पैटर्न

- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): हर बदलाव पर doc जाँचें चलाता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): docs site build, पूर्वावलोकन, और प्रकाशित करती है।
- [कोड रिव्यू](../कोड-रिव्यू/): एक pull request में docs और कोड की एक साथ समीक्षा करता है।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): एक दस्तावेज़ प्रकार जो स्वाभाविक रूप से एक Docs as Code workflow में फ़िट होता है।
- [रनबुक](../रनबुक/): परिचालन docs जो सर्विस के बगल में रहने से सबसे ज़्यादा लाभान्वित होते हैं।
- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): वही “इसे version control में रखें और परखें” विचार infrastructure पर लागू।
- [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/): वही विचार नियमों और अनुपालन जाँचों पर लागू।
- [इनर सोर्स](../इनर-सोर्स/): टीमों में खुला योगदान, जिसे Docs as Code दस्तावेज़ीकरण के लिए आसान बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Anne Gentle, *Docs Like Code*, Just Write Click, 2017। <https://www.docslikecode.com/>
- Write the Docs, “Docs as Code”। <https://www.writethedocs.org/guide/docs-as-code/>
- Jared Bhatti, Zachary Sarah Corleissen, Jen Lambourne, David Nunez, और Heidi Waterhouse, *Docs for Developers: An Engineer's Field Guide to Technical Writing*, Apress, 2021। <https://link.springer.com/book/10.1007/978-1-4842-7217-6>
- Titus Winters, Tom Manshreck, और Hyrum Wright, *Software Engineering at Google: Lessons Learned from Programming Over Time*, O'Reilly, 2020, अध्याय 10, “Documentation”। <https://abseil.io/resources/swe-book/html/ch10.html>
- Andrew Etter, *Modern Technical Writing: An Introduction to Software Documentation*, स्व-प्रकाशित, 2016।
- Daniele Procida, “Diátaxis: a systematic approach to technical documentation authoring”। <https://diataxis.fr/>
- Google, “Google developer documentation style guide”। <https://developers.google.com/style>
- Michael Nygard, “Documenting Architecture Decisions”, Cognitect blog, 2011। <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Vale, दस्तावेज़ीकरण शैली के लिए एक गद्य linter। <https://vale.sh/>
