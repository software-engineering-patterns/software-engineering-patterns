---
title: बाइकशेडिंग
slug: बाइकशेडिंग
category: anti-patterns
kind: anti-pattern
summary: एक समूह अपना समय और ऊर्जा तुच्छ, आसानी से समझे जाने वाले निर्णयों पर खर्च करता है जबकि कठिन, परिणामी निर्णयों को कम जाँच मिलती है।
aliases:
  - बाइकशेडिंग
  - साइकिल-शेड प्रभाव
  - तुच्छता का नियम
  - पार्किंसन का तुच्छता नियम
  - Bikeshedding
  - Law of triviality
  - Parkinson's law of triviality
  - Bike-shed effect
tags:
  - decision-making
  - meetings
  - code-review
  - team-dynamics
related:
  - डिज़ाइन-बाय-कमेटी
  - एनालिसिस-पैरालिसिस
  - कोड-रिव्यू
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया
  - टाइमबॉक्सिंग
  - कॉन्फ़िगरेशन-के-बजाय-परिपाटी
---
# बाइकशेडिंग

## सारांश

bikeshedding तब है जब एक समूह अपने ध्यान का एक असमान हिस्सा तुच्छ मामलों पर खर्च करता है क्योंकि सब उन्हें समझते हैं, जबकि जटिल, महँगे निर्णय कम बहस के साथ पास होते हैं क्योंकि कुछ ही लोग उन्हें चुनौती देने में सक्षम महसूस करते हैं। नाम C. Northcote Parkinson के एक समिति के उदाहरण से आता है जो मिनटों में एक परमाणु reactor स्वीकृत करती है और फिर एक साइकिल shed की सामग्री पर लंबी बहस करती है। software में यह data models, सुरक्षा सीमाओं, और vendor अनुबंधों की त्वरित स्वीकृतियों के बगल में naming, formatting, और रंगों के बारे में लंबे threads के रूप में दिखता है।

## अन्य नाम

Parkinson का [law of triviality](https://en.wikipedia.org/wiki/Law_of_triviality), साइकिल-शेड प्रभाव (bike-shed effect), या “bikeshed को रंगना”। software समुदाय ने यह शब्द बड़े पैमाने पर एक FreeBSD mailing list को Poul-Henning Kamp के 1999 के संदेश के ज़रिए अपनाया, जो अब bikeshed.org पर संरक्षित है, जिसने इसका उपयोग यह समझाने के लिए किया कि एक छोटे बदलाव ने उत्तरों की बाढ़ क्यों खींची। Karl Fogel की *Producing Open Source Software* ने इसे open source projects के लिए और लोकप्रिय बनाया।

## लक्षण

- **समीक्षा टिप्पणियाँ सौंदर्य पर केंद्रित होती हैं।** एक pull request जो transaction isolation बदलता है बीस टिप्पणियाँ पाता है, सभी variable नामों और import क्रम के बारे में।
- **चर्चा की लंबाई दाँव से विपरीत रूप से संबंधित है।** logo रंग के बारे में बैठक अधिक चलती है; database migration के बारे में वाली जल्दी समाप्त होती है।
- **आसान विषयों पर कई प्रतिभागी, कठिन पर कुछ।** एक config file format के बारे में threads पूरी टीम को आकर्षित करते हैं, जबकि payments ledger के लिए डिज़ाइन दस्तावेज़ का एक समीक्षक है।
- **फिर से खोले निर्णय।** tabs बनाम spaces या JSON (JavaScript Object Notation) fields के लिए `camelCase` बनाम `snake_case` जैसे प्रश्न हर कुछ महीनों में लौटते हैं।
- **थकान द्वारा स्वीकृति।** परिणामी item एक लंबी बैठक के अंत में स्वीकृत होता है क्योंकि लोग थके हैं, इसलिए नहीं कि वे संतुष्ट हैं।

## कारण

- **सबकी एक राय हो सकती है।** Parkinson की अंतर्दृष्टि यह है कि लोग वहाँ योगदान करते हैं जहाँ वे विषय समझते हैं। एक bike shed सबके अनुभव में है; एक reactor नहीं, इसलिए लोग विशेषज्ञों की बात मानते हैं या चुप रहते हैं।
- **योगदान करते दिखना चाहना।** समीक्षाओं और बैठकों में, लोग कुछ जोड़ना चाहते हैं। एक naming टिप्पणी एक सुरक्षित, दृश्य योगदान है।
- **लापता डिफ़ॉल्ट।** जब टीम के पास कोई formatter, style guide, या naming परिपाटी नहीं, हर सौंदर्य चुनाव हर बार बहस के लिए खुला है।
- **कोई निर्णय स्वामी नहीं।** जब कोई एक विषय बंद करने के लिए जवाबदेह नहीं, बातचीत तब तक जारी रहती है जब तक किसी की पसंद है।
- **कठिन विषय बुरी तरह प्रस्तुत किए जाते हैं।** एक डिज़ाइन दस्तावेज़ जो अपने जोखिम भरे चुनावों को अनुच्छेद नौ में छिपाता है समीक्षकों को जुड़ने के लिए कुछ ठोस नहीं देता, इसलिए वे उससे जुड़ते हैं जो वे देख सकते हैं।
- **कम मनोवैज्ञानिक सुरक्षा।** reactor के बारे में एक बुनियादी प्रश्न पूछना जोखिम भरा लगता है; shed के रंग की आलोचना करना नहीं।

## परिणाम

- **जोखिम असमीक्षित जाता है।** जिन निर्णयों को उलटना महँगा है उन्हें सबसे कम जाँच मिलती है, जो आप जो चाहते हैं उसका विपरीत है।
- **बर्बाद समय और धीमी delivery।** तुच्छ बातों पर लंबे threads merges और बैठकों में देरी करते हैं, और हर फिर से खोली शैली बहस पूरी टीम को खर्च करवाती है।
- **योगदानकर्ता burnout।** जो लेखक हर बदलाव पर दर्जनों nitpicks पाते हैं वे सुधार प्रस्तावित करना बंद कर देते हैं, जिसकी open source maintainers ने वर्षों से रिपोर्ट की है।
- **उथली सहमति।** लोग मानते हैं कि एक निर्णय की पूरी तरह समीक्षा हुई क्योंकि thread लंबा था, जब लंबा भाग किसी और चीज़ के बारे में था।
- **समिति डिज़ाइन की ओर बहाव।** विवरणों पर लंबी समूह बहस [डिज़ाइन बाय कमेटी](../डिज़ाइन-बाय-कमेटी/) की ओर धकेलती है, जहाँ सबकी पसंद समायोजित होती है और परिणाम असंगत होता है।

## उदाहरण

यहाँ एक टीम का pull request है जिसके पास कोई formatter और कोई समीक्षा मार्गदर्शन नहीं था। इसने एक order-refund प्रवाह बदला, और समीक्षा thread ऐसा दिखा:

- naming (`refundAmt` बनाम `refundAmountCents`), import क्रम, और `for...of` या `forEach` उपयोग करें इस पर 14 टिप्पणियाँ।
- इस तथ्य पर 0 टिप्पणियाँ कि refund order पंक्ति lock होने से पहले जारी किया गया, इसलिए दो समवर्ती refund अनुरोध दोनों सफल हो सकते थे।

समीक्षाधीन कोड:

```typescript
interface Order { id: string; capturedCents: number; refundedCents: number }

export async function refundOrder(
  db: { getOrder(id: string): Promise<Order>; saveOrder(o: Order): Promise<void> },
  payments: { refund(orderId: string, cents: number): Promise<void> },
  orderId: string,
  refundAmt: number,
): Promise<void> {
  const order = await db.getOrder(orderId);
  if (order.refundedCents + refundAmt > order.capturedCents) {
    throw new Error("Refund exceeds captured amount");
  }
  await payments.refund(orderId, refundAmt); // money leaves before state is saved
  order.refundedCents += refundAmt;
  await db.saveOrder(order); // last write wins; concurrent refunds both pass the check
}
```

bug एक क्लासिक read-check-write race था, और यह ship हुआ। हर समीक्षक ने कोड पढ़ा; हर एक ने उस भाग पर टिप्पणी की जिसके बारे में वे निश्चित थे।

## रीफ़ैक्टर किया गया समाधान

आप लोगों को राय रखने से नहीं रोक सकते, लेकिन आप तुच्छ निर्णयों को चर्चा से हटा सकते हैं और ध्यान को महँगे निर्णयों की ओर मोड़ सकते हैं।

1. **bike shed को स्वचालित करें।** एक बार एक formatter और एक linter configuration चुनें, उन्हें check in करें, और CI (continuous integration) में लागू करें। तब formatting एक समीक्षा विषय नहीं है। यह टीम पर स्वयं लागू [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/) है।
2. **जोखिम भरे बदलावों को स्वयं घोषित करवाएँ।** लेखकों से यह बताने को कहें कि एक बदलाव के बारे में क्या कठिन है, और tooling को संवेदनशील क्षेत्रों को चिह्नित करने दें।
3. **अवरोधक को गैर-अवरोधक टिप्पणियों से अलग करें।** कई टीमें सौंदर्य टिप्पणियों के आगे “nit:” लगाती हैं ताकि लेखक उन्हें स्वतंत्र रूप से अनदेखा कर सके।
4. **हर निर्णय को एक स्वामी और एक समय-सीमा दें।** एक चर्चा को [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) करना और यह नाम देना कि कौन तय करता है उन बहसों को समाप्त करता है जो अन्यथा हमेशा चलतीं।
5. **निर्णय दर्ज करें।** एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) उसी बहस को फिर से शुरू होने से रोकता है, क्योंकि तर्क लिखा हुआ है।

टीम के सुधार ने एक formatter को एक छोटे समीक्षा helper के साथ मिलाया जो diff पढ़ता है और समीक्षकों को बताता है कि पहले कहाँ देखना है:

```typescript
interface ChangedFile { path: string; addedLines: string[] }
interface ReviewFocus { path: string; reasons: string[] }

const riskRules: { reason: string; test: (file: ChangedFile) => boolean }[] = [
  { reason: "touches money movement", test: (f) => /payments|refund|ledger/.test(f.path) },
  { reason: "changes a database migration", test: (f) => f.path.startsWith("migrations/") },
  { reason: "reads then writes shared state without a lock or transaction",
    test: (f) => f.addedLines.some((l) => /\bget\w*\(/.test(l)) &&
                 f.addedLines.some((l) => /\bsave\w*\(/.test(l)) &&
                 !f.addedLines.some((l) => /transaction|forUpdate|withLock/.test(l)) },
  { reason: "changes authentication or authorization", test: (f) => /auth|permission|session/.test(f.path) },
];

export function reviewFocus(files: ChangedFile[]): ReviewFocus[] {
  return files
    .map((file) => ({ path: file.path, reasons: riskRules.filter((r) => r.test(file)).map((r) => r.reason) }))
    .filter((focus) => focus.reasons.length > 0);
}

// Usage: posted as the first review comment by the CI job.
const focus = reviewFocus([
  { path: "src/payments/refund.ts", addedLines: ["const order = await db.getOrder(orderId);", "await db.saveOrder(order);"] },
  { path: "src/ui/RefundButton.tsx", addedLines: ["<Button variant=\"danger\">Refund</Button>"] },
]);
for (const f of focus) console.log(`Review first: ${f.path} (${f.reasons.join("; ")})`);
```

heuristics अपरिष्कृत हैं, और यह ठीक है। उनका काम reactor को agenda के शीर्ष पर रखना है। style टिप्पणियों को व्यर्थ बनाने वाले एक formatter के साथ मिलकर, समीक्षकों ने अपना ध्यान refund पथ पर खर्च किया, और अगले संस्करण ने जाँच और अपडेट को एक row lock के साथ एक transaction में लपेटा।

बैठकों के लिए, वही विचार लागू होता है: परिणामी item पहले रखें, पहले से एक छोटा लिखित प्रस्ताव प्रसारित करें (एक [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/) अच्छा काम करता है), और स्पष्ट रूप से बताएँ कि कौन से भाग चर्चा के लिए खुले हैं और कौन से तय हैं।

## कब उपयोग करें

एक छोटे, दृश्य निर्णय पर समूह का समय खर्च करना उचित है जब:

- **“तुच्छ” चुनाव उपयोगकर्ता-सामने है और बाद में बदलना कठिन है**, जैसे एक सार्वजनिक एपीआई (एप्लिकेशन प्रोग्रामिंग इंटरफ़ेस) फ़ील्ड नाम, एक यूआरएल योजना, या एक कमांड-लाइन फ़्लैग। सार्वजनिक अनुबंधों में नाम बाइक शेड नहीं हैं।
- **आप जानबूझकर एक नई टीम के साथ तालमेल बना रहे हैं**, और एक कम-दाँव निर्णय सबके लिए असहमति का अभ्यास करने का एक सुरक्षित तरीका है।
- **चर्चा की लागत वास्तव में छोटी है**, कुछ मिनट, और चुनाव पर लोगों का संरेखित होना बाद के मंथन को रोकता है।

## कब उपयोग न करें

- **जब एक उपकरण तय कर सकता है।** formatting, import क्रम, और lint-स्तरीय naming नियम स्वचालन के हैं।
- **जब एक परिणामी निर्णय प्रतीक्षा कर रहा है।** आसान item को कठिन के लिए आरक्षित समय कभी न खाने दें।
- **जोखिम भरे बदलावों की code review में।** सौंदर्य टिप्पणियों को वैकल्पिक चिह्नित किया जाना चाहिए या तब तक छोड़ दिया जाना चाहिए जब तक ठोस प्रश्नों के उत्तर न मिलें।
- **जब विषय पहले से तय था।** record की ओर इशारा करें और आगे बढ़ें जब तक नई जानकारी न हो।
- **जब एक व्यक्ति इसका स्वामी हो सकता है।** छोटे निर्णय एक स्वामी को सौंपें और उनका चुनाव स्वीकार करें।

## संबंधित पैटर्न

- [डिज़ाइन बाय कमेटी](../डिज़ाइन-बाय-कमेटी/): जो तब परिणाम होता है जब हर विवरण पर हर प्रतिभागी की पसंद संतुष्ट करनी होती है; bikeshedding इसके engines में से एक है।
- [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/): बहुत अधिक विश्लेषण के कारण निर्णयों पर रुकना; bikeshedding ग़लत निर्णयों पर बहुत अधिक चर्चा है।
- [कोड रिव्यू](../कोड-रिव्यू/): bikeshedding द्वारा सबसे अधिक बार हानि पहुँचाया अभ्यास, और जहाँ स्वचालन और ध्यान संकेत सबसे अधिक मदद करते हैं।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): निर्णयों को लिखता है ताकि वे फिर से न खोले जाएँ।
- [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/): लिखित समीक्षा को संरचित करता है ताकि कठिन प्रश्न स्पष्ट हों।
- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): किसी भी विषय द्वारा लिए जा सकने वाले समय को सीमित करता है।
- [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/): डिफ़ॉल्ट पर सहमत होकर छोटे निर्णयों की पूरी श्रेणियाँ हटाता है।

## संदर्भ और आगे पढ़ने के लिए

- C. Northcote Parkinson, *Parkinson's Law, and Other Studies in Administration*, Houghton Mifflin, 1957। मूल साइकिल-shed और परमाणु reactor उदाहरण। <https://en.wikipedia.org/wiki/Parkinson%27s_law>
- Wikipedia, “Law of triviality”। <https://en.wikipedia.org/wiki/Law_of_triviality>
- Poul-Henning Kamp, “Why Should I Care What Color the Bikeshed Is?”, एक FreeBSD mailing list को संदेश, 1999। <https://bikeshed.org/>
- Karl Fogel, *Producing Open Source Software: How to Run a Successful Free Software Project*, O'Reilly Media, 2005; online अद्यतन संस्करण। <https://producingoss.com/>
- Tom DeMarco और Timothy Lister, *Peopleware: Productive Projects and Teams*, Dorset House, 1987। बैठकों, टीम गतिशीलता, और ध्यान की रक्षा पर।
- Michael Nygard, “Documenting Architecture Decisions”, Cognitect blog, 2011। वह post जिसने architecture decision records प्रस्तुत किए।
- Amy C. Edmondson, *The Fearless Organization*, Wiley, 2018। मनोवैज्ञानिक सुरक्षा पर और लोग कठिन विषयों पर बोलने से क्यों बचते हैं।
